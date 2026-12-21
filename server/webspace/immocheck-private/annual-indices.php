<?php
declare(strict_types=1);

const NIC_GENESIS_ANNUAL = [
    'property' => ['61262-0001', '61262', null, 'Häuserpreisindex'],
    'rent' => ['61111-0005', '61111', 'CC13-73', 'Verbraucherpreisindex'],
];

function nic_genesis_annual_parse(string $csv, string $series, int $lastYear, string $updatedAt): array {
    [$table,$statistic,$attribute,$label]=NIC_GENESIS_ANNUAL[$series];
    $stream=fopen('php://temp','w+');
    fwrite($stream,preg_replace('/^\xEF\xBB\xBF/','',$csv));
    rewind($stream);
    try {
        $columns=fgetcsv($stream,0,';','"','');
        if(!is_array($columns)||array_diff(['statistics_code','time_code','time','value','value_variable_label'],$columns))
            throw new RuntimeException('Unexpected GENESIS columns');
        $column=array_flip($columns);
        $attributes=array_values(preg_grep('/^\d+_variable_attribute_code$/',$columns));
        $indices=[];
        while(($cells=fgetcsv($stream,0,';','"',''))!==false){
            $cell=static fn(string $name): string=>trim((string)($cells[$column[$name]]??''));
            if($cell('statistics_code')!==$statistic||$cell('time_code')!=='JAHR'||
                !str_contains($cell('value_variable_label'),$label))continue;
            if($attribute!==null&&!in_array($attribute,array_map($cell,$attributes),true))continue;
            $year=$cell('time');
            if(!preg_match('/^\d{4}$/D',$year)||(int)$year>$lastYear||(int)$year<1900)continue;
            $raw=$cell('value');
            if(in_array($raw,['','.','…','-','/','x'],true))continue;
            if(!preg_match('/^(\d+(?:[,.]\d+)?)(?:\s*([prb]))?$/D',$raw,$match))
                throw new RuntimeException('Unexpected GENESIS value');
            $value=(float)str_replace(',','.',$match[1]);
            if($value<=0||$value>10000||isset($indices[$year]))throw new RuntimeException('Ambiguous annual index');
            $indices[$year]=['year'=>(int)$year,'index'=>$value,
                'status'=>($match[2]??'')==='p'?'provisional':'published'];
        }
    } finally {fclose($stream);}
    if(count($indices)<2)throw new RuntimeException('Annual series is incomplete');
    ksort($indices,SORT_NUMERIC);
    foreach($indices as $year=>&$entry){
        $prior=$indices[$year-1]['index']??null;
        $entry['rate']=$prior===null?null:round(100*($entry['index']/$prior-1),6);
        $entry['source']='Destatis, GENESIS '.$table.($attribute===null?'':' · '.$attribute);
        $entry['updatedAt']=$updatedAt;
    }
    unset($entry);
    return $indices;
}

function nic_genesis_annual_csv(string $table, string $token, int $lastYear): string {
    if(!class_exists(ZipArchive::class))throw new RuntimeException('PHP ZIP extension required');
    $context=stream_context_create(['http'=>[
        'method'=>'POST','timeout'=>20,'follow_location'=>0,
        'header'=>"Content-Type: application/x-www-form-urlencoded\r\nusername: ".$token."\r\n",
        'content'=>http_build_query(['name'=>$table,'area'=>'public','format'=>'ffcsv',
            'startyear'=>'1991','endyear'=>$lastYear,'compress'=>'true','job'=>'false','language'=>'de'])
    ]]);
    $body=@file_get_contents('https://genesis.destatis.de/genesisWS/rest/2020/data/tablefile',false,$context,0,5000001);
    if(!is_string($body)||strlen($body)>5000000||!str_starts_with($body,"PK\x03\x04"))
        throw new RuntimeException('GENESIS download failed');
    $file=tempnam(sys_get_temp_dir(),'nic-genesis-');
    if($file===false)throw new RuntimeException('Temporary ZIP unavailable');
    try {
        if(file_put_contents($file,$body)!==strlen($body))throw new RuntimeException('Temporary ZIP write failed');
        $zip=new ZipArchive();
        if($zip->open($file,ZipArchive::RDONLY)!==true)throw new RuntimeException('Invalid GENESIS ZIP');
        try {
            for($i=0;$i<$zip->numFiles;$i++){
                $entry=$zip->statIndex($i);
                if(!$entry||!preg_match('/\.csv$/iD',$entry['name']))continue;
                if($entry['size']>12000000)throw new RuntimeException('GENESIS CSV exceeds size limit');
                $csv=$zip->getFromIndex($i);
                if(is_string($csv))return $csv;
            }
        }finally{$zip->close();}
        throw new RuntimeException('GENESIS CSV missing');
    } finally {@unlink($file);}
}

function nic_genesis_read(string $path): array {
    $raw=is_file($path)?@file_get_contents($path,false,null,0,300000):false;
    $data=is_string($raw)?json_decode($raw,true):null;
    if(!is_array($data)||!isset($data['property'],$data['rent'],$data['updatedAt']))
        return ['status'=>'unavailable','property'=>(object)[],'rent'=>(object)[]];
    $data['status']=strtotime($data['updatedAt'])<time()-3*86400?'stale':'current';
    return $data;
}

function nic_genesis_refresh(string $path, string $token, ?callable $download=null): void {
    $download??='nic_genesis_annual_csv';
    if(!preg_match('/^[A-Za-z0-9_-]{20,128}$/D',$token))throw new InvalidArgumentException('GENESIS API token missing or invalid');
    $lock=fopen($path.'.lock','c');
    if($lock===false)throw new RuntimeException('GENESIS lock unavailable');
    try {
        if(!flock($lock,LOCK_EX|LOCK_NB))return;
        $existing=nic_genesis_read($path);
        if(isset($existing['updatedAt'])&&strtotime($existing['updatedAt'])>time()-20*3600)return;
        $lastYear=(int)(new DateTimeImmutable('now',new DateTimeZone('Europe/Berlin')))->format('Y')-1;
        $date=gmdate(DATE_ATOM);
        $data=['updatedAt'=>$date];
        foreach(NIC_GENESIS_ANNUAL as $series=>[$table]){
            $data[$series]=nic_genesis_annual_parse($download($table,$token,$lastYear),$series,$lastYear,$date);
        }
        $json=json_encode($data,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
        $temp=tempnam(dirname($path),'.annual-indices-');
        if($temp===false)throw new RuntimeException('GENESIS cache unavailable');
        try {
            if(file_put_contents($temp,$json)!==strlen($json)||!rename($temp,$path))
                throw new RuntimeException('GENESIS cache publication failed');
        } finally {if(is_file($temp))@unlink($temp);}
    } finally {fclose($lock);}
}
