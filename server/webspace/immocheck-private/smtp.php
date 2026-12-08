<?php
declare(strict_types=1);
// Minimal SMTP client: implicit TLS on 465 or mandatory STARTTLS on 587.
// Certificate and peer-name verification are enabled; no cleartext fallback.
final class NicSmtpOutcomeUnknown extends RuntimeException {}
final class NicSmtpRejected extends RuntimeException {
    public function __construct(
        string $message,
        int $status,
        public readonly ?string $enhancedStatus = null,
        public readonly ?string $category = null,
        ?Throwable $previous = null,
    ) { parent::__construct($message,$status,$previous); }

    public static function fromReply(int $status,string $reply): self {
        preg_match('/\b[245]\.[0-9]{1,3}\.[0-9]{1,3}\b/',$reply,$enhanced);
        $category=null;
        foreach ([
            'message-format'=>'/invalid header|malformed|line too long|syntax error/i',
            'sender-authentication'=>'/\b(?:SPF|DKIM|DMARC)\b/i',
            'sender-address'=>'/sender address|sender mismatch|not owned by/i',
            'blocklist'=>'/\b(?:SC-001|block.?list|black.?list)\b/i',
            'spam-filter'=>'/\b(?:spam|UCE)\b/i',
            'content-policy'=>'/policy|content rejected/i',
            'rate-limit'=>'/rate limit|too many messages/i',
        ] as $name=>$pattern) {
            if(preg_match($pattern,$reply)){ $category=$name; break; }
        }
        // Keep only structured status and known categories. Server text may contain private data.
        return new self('SMTP rejected',$status,$enhanced[0]??null,$category);
    }
}

function nic_send_code(array $smtp, string $to, string $code): void {
    nic_send_message($smtp,$to,'Dein ImmoCheck-Anmeldecode',"Dein Anmeldecode lautet: $code\n\nEr ist 10 Minuten gültig und nur einmal verwendbar.\nWenn du diesen Code nicht angefordert hast, ignoriere diese E-Mail.\n");
}
function nic_mailbox(string $address): string {
    if (strlen($address)>254 || preg_match('/[^\x21-\x7e]/',$address) || !filter_var($address,FILTER_VALIDATE_EMAIL)) {
        throw new InvalidArgumentException('Invalid mail address');
    }
    return '<'.$address.'>';
}

function nic_mail_header(string $value): string {
    if (!preg_match('//u',$value) || preg_match('/[\x00-\x1f\x7f]/',$value) || strlen($value)>240) {
        throw new InvalidArgumentException('Invalid mail header');
    }
    preg_match_all('/.{1,12}/us',$value,$parts);
    return implode("\r\n ",array_map(fn($part) => '=?UTF-8?B?'.base64_encode($part).'?=',$parts[0]));
}

function nic_mail_payload(array $smtp, string $to, string $subject, string $body, array $options): array {
    $from=nic_mailbox($smtp['from']);
    $headers=[
        'From: '.nic_mail_header($options['fromName']??$smtp['from_name']).' '.$from,
        'To: '.nic_mailbox($to),
        'Subject: '.nic_mail_header($subject),
        'Message-ID: <'.bin2hex(random_bytes(16)).'@'.substr(strrchr($smtp['from'],'@'),1).'>',
        'Date: '.date(DATE_RFC2822),
        'MIME-Version: 1.0',
    ];
    if (isset($options['replyTo'])) $headers[]='Reply-To: '.nic_mailbox($options['replyTo']);
    $recipients=[$to];
    foreach (['cc','bcc'] as $type) {
        $addresses=$options[$type]??[];
        $mailboxes=array_map('nic_mailbox',$addresses);
        if ($mailboxes && ($type==='cc' || ($options['includeBccHeader']??false)===true)) {
            $headers[]=ucfirst($type).': '.implode(",\r\n ",$mailboxes);
        }
        array_push($recipients,...$addresses);
    }
    $encode=fn(string $bytes): string => rtrim(chunk_split(base64_encode($bytes),76,"\r\n"));
    $text="Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n".$encode($body);
    $attachments=$options['attachments']??[];
    if ($attachments) {
        $boundary='nic-'.bin2hex(random_bytes(18));
        $headers[]='Content-Type: multipart/mixed; boundary="'.$boundary.'"';
        $parts=[$text];
        foreach ($attachments as $attachment) {
            $name=$attachment['name'];
            if (!preg_match('/\A[a-zA-Z0-9][a-zA-Z0-9._ -]{0,95}\.pdf\z/i',$name) || !str_starts_with($attachment['bytes'],'%PDF-')) {
                throw new InvalidArgumentException('Invalid PDF attachment');
            }
            $parts[]="Content-Type: application/pdf\r\nContent-Disposition: attachment; filename=\"$name\"\r\nContent-Transfer-Encoding: base64\r\n\r\n".$encode($attachment['bytes']);
        }
        $text="--$boundary\r\n".implode("\r\n--$boundary\r\n",$parts)."\r\n--$boundary--";
    } else {
        $headers[]='Content-Type: text/plain; charset=UTF-8';
        $headers[]='Content-Transfer-Encoding: base64';
        $text=$encode($body);
    }
    return ['recipients'=>array_values(array_unique($recipients)), 'message'=>implode("\r\n",$headers)."\r\n\r\n".$text];
}

function nic_personal_smtp_public_ip(string $ip): bool {
    // Fail closed on PHP versions without the global-range filter.
    if(!defined('FILTER_FLAG_GLOBAL_RANGE'))return false;
    if(!filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_GLOBAL_RANGE))return false;
    // Do not accept IPv4-mapped or transition IPv6 endpoints.
    if(str_contains($ip,':')){
        $packed=inet_pton($ip);
        if($packed===false|| (ord($packed[0])&0xe0)!==0x20)return false;
        if(str_starts_with(bin2hex($packed),'2002')||str_starts_with(bin2hex($packed),'20010000'))return false;
    }
    return true;
}
function nic_send_message(array $smtp, string $to, string $subject, string $body, ?string $pdf = null, array $options = [], bool $envelopeOnly = false): void {
    if ($pdf!==null) $options['attachments']=array_merge([['name'=>'Abrechnung.pdf','bytes'=>$pdf]],$options['attachments']??[]);
    $payload=nic_mail_payload($smtp,$to,$subject,$body,$options);
    foreach ([$smtp['user'],$smtp['host']] as $value) {
        if (!is_string($value) || preg_match('/[\r\n\x00]/',$value)) throw new RuntimeException('SMTP configuration');
    }
    $implicit = $smtp['encryption'] === 'tls' && (int)$smtp['port'] === 465;
    $starttls = $smtp['encryption'] === 'starttls' && (int)$smtp['port'] === 587;
    if (!$implicit && !$starttls) throw new RuntimeException('SMTP TLS required');
    $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $smtp['host'], 'allow_self_signed' => false]]);
    $deadline=microtime(true)+45;
    $phase='dns';
    $destination=$smtp['host'];
    $phase='connect';
    if(microtime(true)>=$deadline)throw new RuntimeException('SMTP timeout: dns');
    $socket = @stream_socket_client(($implicit ? 'tls://' : 'tcp://') . $destination . ':' . $smtp['port'], $errno, $errstr, min(15,max(0.001,$deadline-microtime(true))), STREAM_CLIENT_CONNECT, $ctx);
    if (!$socket) throw new RuntimeException('SMTP unavailable');
    $setTimeout=function()use($socket,$deadline,&$phase):void{
        $remaining=min(15,$deadline-microtime(true));
        if($remaining<=0)throw new RuntimeException('SMTP timeout: '.$phase);
        $seconds=(int)$remaining;
        stream_set_timeout($socket,$seconds,(int)(($remaining-$seconds)*1000000));
    };
    $read = function (array $allowed) use ($socket,$setTimeout,&$phase): void {
        $lines = 0;
        do {
            $setTimeout();
            $line = fgets($socket, 4096);
            if(stream_get_meta_data($socket)['timed_out'])throw new RuntimeException('SMTP timeout: '.$phase);
            if ($line === false || ++$lines > 100) throw new RuntimeException('SMTP response');
            if (!preg_match('/\A[2-5][0-9]{2}[ -]/',$line)) throw new RuntimeException('Invalid SMTP response');
            $status = (int)substr($line, 0, 3);
            $more = isset($line[3]) && $line[3] === '-';
        } while ($more);
        if ($status>=400) throw NicSmtpRejected::fromReply($status,$line);
        if (!in_array($status, $allowed, true)) throw new RuntimeException('Unexpected SMTP response');
    };
    $write = function (string $data) use ($socket,$setTimeout,&$phase): void {
        $offset = 0;
        while ($offset < strlen($data)) {
            $setTimeout();
            $n = fwrite($socket, substr($data, $offset));
            if(stream_get_meta_data($socket)['timed_out'])throw new RuntimeException('SMTP timeout: '.$phase);
            if (!$n) throw new RuntimeException('SMTP write');
            $offset += $n;
        }
    };
    $command = function (string $line, array $allowed) use ($write, $read): void { $write($line . "\r\n"); $read($allowed); };
    try {
        $phase='greeting';$read([220]); $command('EHLO immocheck.local', [250]);
        if ($starttls) {
            $phase='starttls';$command('STARTTLS', [220]);$setTimeout();
            if (stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT) !== true) throw new RuntimeException('SMTP TLS');
            $command('EHLO immocheck.local', [250]);
        }
        $phase='auth';$command('AUTH LOGIN', [334]);
        $command(base64_encode($smtp['user']), [334]);
        $command(base64_encode($smtp['password']), [235]);
        $phase='envelope';$command('MAIL FROM:<' . $smtp['from'] . '>', [250]);
        foreach ($payload['recipients'] as $recipient) $command('RCPT TO:'.nic_mailbox($recipient),[250,251]);
        if ($envelopeOnly) {
            $command('RSET', [250]);
            try { $command('QUIT', [221]); } catch (Throwable $ignored) {}
            return;
        }
        $phase='data';$command('DATA', [354]);
        try { $command($payload['message']."\r\n.",[250]); }
        catch (NicSmtpRejected $e) { throw new NicSmtpRejected('SMTP DATA rejected',$e->getCode(),$e->enhancedStatus,$e->category,$e); }
        catch (Throwable $e) { throw new NicSmtpOutcomeUnknown('SMTP acceptance unknown',0,$e); }
        // Acceptance of DATA is final; a failed QUIT must not report a false send failure.
        try { $command('QUIT', [221]); } catch (Throwable $ignored) {}
    } finally { fclose($socket); }
}
