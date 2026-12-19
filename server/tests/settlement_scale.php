<?php
declare(strict_types=1);

// Run on an empty disposable nic_ci database only. This exercises the
// owner-scoped MariaDB storage path, without HTTP, OCR, PDF or authentication.
if(PHP_SAPI!=='cli'||getenv('NIC_DISPOSABLE_DB')!=='1')exit(1);
require __DIR__.'/../webspace/immocheck-private/app.php';

const SCALE_DB=['db'=>['host'=>'127.0.0.1','name'=>'nic_ci','user'=>'nic_ci','password'=>'nic_ci_test_only']];
const OWNER_PATTERN='9f9f9f9f9';
function scale_user_id(int $i): string {return sprintf('%032x',$i);}
function scale_record_id(int $i): string {return '00000000-0000-4000-8000-'.OWNER_PATTERN.sprintf('%03x',$i);}
function scale_payload(): string {
    $draft=['modelVersion'=>2,'contactVersion'=>1,'contacts'=>[],'objects'=>[],'units'=>[],'leases'=>[],'rows'=>[],'fields'=>new stdClass()];
    for($i=1;$i<=20;$i++)$draft['contacts'][scale_record_id($i)]=['Mieter/in','Test','Kontakt '.$i,'',''];
    for($i=1;$i<=5;$i++)$draft['objects'][]=['id'=>scale_record_id(20+$i),'fields'=>['propertyName'=>'Objekt '.$i,'propertyUnits'=>'2']];
    for($i=1;$i<=10;$i++){
        $unit=scale_record_id(30+$i);
        $draft['units'][]=['id'=>$unit,'objectId'=>scale_record_id(20+(int)ceil($i/2)),'name'=>'Einheit '.$i,'area'=>'60',
            'meters'=>[['id'=>scale_record_id(60+$i),'kind'=>'meter-cold-water','number'=>(string)$i,
                'unit'=>'m³','label'=>'Kaltwasser','location'=>'Keller','installed'=>'2025-01-01','active'=>true,'readings'=>[
                    ['id'=>scale_record_id(80+$i),'date'=>'2025-01-01','value'=>'100','method'=>'Vor Ort','note'=>''],
                    ['id'=>scale_record_id(90+$i),'date'=>'2025-12-31','value'=>'120','method'=>'Vor Ort','note'=>''],
                ],
            ]]];
        $draft['leases'][]=['id'=>scale_record_id(45+$i),'unitId'=>$unit,'tenantId'=>scale_record_id($i),'start'=>'2025-01-01','end'=>'',
            'periods'=>[['id'=>scale_record_id(110+$i),'validFrom'=>'2025-01-01','coldRent'=>'500','operatingCosts'=>'100','heatingCosts'=>'50']]];
    }
    return json_encode(['values'=>['nic-settlement-draft-v1'=>json_encode($draft,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR)]],JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
}
function scale_seed(PDO $db,int $accounts,string $template): void {
    if((int)nic_query($db,'SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()')->fetchColumn()!==0)
        throw new RuntimeException('Lasttest erfordert eine leere Testdatenbank.');
    foreach(nic_schema_statements(file_get_contents(__DIR__.'/../webspace/immocheck-private/schema.sql')) as $sql){
        if(preg_match('/^CREATE TABLE IF NOT EXISTS nic_(users|user_data) \(/',$sql))$db->exec($sql);
    }
    $now=nic_now();
    for($start=1;$start<=$accounts;$start+=200){
        $size=min(200,$accounts-$start+1);
        $users=[];$drafts=[];
        for($i=$start;$i<$start+$size;$i++){
            $id=scale_user_id($i);
            array_push($users,$id,'benchmark-'.$i.'@example.test','Test','Konto',$now,$now);
            array_push($drafts,$id,'settlement-state',str_replace(OWNER_PATTERN,sprintf('%09x',$i),$template),$now);
        }
        $db->beginTransaction();
        try{
            nic_query($db,'INSERT INTO nic_users(id,email,first_name,last_name,verified_at,created_at) VALUES '.
                implode(',',array_fill(0,$size,'(?,?,?,?,?,?)')),$users);
            nic_query($db,'INSERT INTO nic_user_data(user_id,namespace,payload,updated_at) VALUES '.
                implode(',',array_fill(0,$size,'(?,?,?,?)')),$drafts);
            $db->commit();
        }catch(Throwable $error){$db->rollBack();throw $error;}
    }
}
function scale_update(PDO $db,string $owner,int $expected,string $payload): bool {
    $db->beginTransaction();
    try{
        $active=nic_query($db,"SELECT id FROM nic_users WHERE id=? AND status='active' FOR UPDATE",[$owner])->fetchColumn();
        $revision=nic_query($db,"SELECT revision FROM nic_user_data WHERE user_id=? AND namespace='settlement-state' FOR UPDATE",[$owner])->fetchColumn();
        if(!$active||(int)$revision!==$expected){$db->rollBack();return false;}
        nic_query($db,"UPDATE nic_user_data SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND namespace='settlement-state'",
            [$payload,nic_now(),$owner]);
        $db->commit();
        return true;
    }catch(Throwable $error){$db->rollBack();throw $error;}
}
function scale_worker(int $worker,int $accounts,int $operations,string $template): array {
    $db=nic_db(SCALE_DB);
    $read=[];$write=[];
    $collision=scale_update($db,scale_user_id($accounts),1,str_replace(OWNER_PATTERN,sprintf('%09x',$accounts),$template));
    for($i=0;$i<$operations;$i++){
        // Each worker samples disjoint keys. A separate hot-key check exercises concurrent revisions.
        $slot=($i*7919+$worker*104729)%intdiv($accounts-1,16);
        $owner=scale_user_id($slot*16+$worker+1);
        $start=hrtime(true);
        $row=nic_query($db,"SELECT payload,revision FROM nic_user_data WHERE user_id=? AND namespace='settlement-state'",[$owner])->fetch(PDO::FETCH_ASSOC);
        if(!$row)throw new RuntimeException('Stammdaten fehlen im Lasttest.');
        if($i%4===0){
            $state=json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR);
            $draft=nic_validate_versioned_contact_draft($state['values']['nic-settlement-draft-v1']);
            nic_master_draft_ids($draft);
            $draft->fields->benchmark=(string)$i;
            $state['values']['nic-settlement-draft-v1']=json_encode($draft,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
            if(!scale_update($db,$owner,(int)$row['revision'],json_encode($state,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR)))
                throw new RuntimeException('Unerwarteter Konflikt zwischen getrennten Konten.');
            $write[]=(hrtime(true)-$start)/1000000;
        }else $read[]=(hrtime(true)-$start)/1000000;
    }
    return ['read'=>$read,'write'=>$write,'hotKeyAccepted'=>$collision];
}
function scale_latency(array $times): array {
    sort($times,SORT_NUMERIC);
    $count=count($times);
    $percentile=static fn(float $p)=>round($times[max(0,(int)ceil($p*$count)-1)],3);
    return ['count'=>$count,'p50_ms'=>$percentile(.5),'p95_ms'=>$percentile(.95),'p99_ms'=>$percentile(.99)];
}

$accounts=filter_var($argv[1]??'100000',FILTER_VALIDATE_INT,['options'=>['min_range'=>32,'max_range'=>100000]]);
$operations=filter_var($argv[2]??'320',FILTER_VALIDATE_INT,['options'=>['min_range'=>4,'max_range'=>2000]]);
if($accounts===false||$operations===false)throw new InvalidArgumentException('Ungültige Testgröße.');
$db=nic_db(SCALE_DB);
if(nic_query($db,'SELECT DATABASE()')->fetchColumn()!=='nic_ci')throw new RuntimeException('Falsche Testdatenbank.');
$version=nic_query($db,'SELECT VERSION()')->fetchColumn();
$template=scale_payload();
$start=hrtime(true);
scale_seed($db,$accounts,$template);
$seedSeconds=(hrtime(true)-$start)/1000000000;
$statistics=nic_query($db,"SELECT COUNT(*) AS accounts,SUM(OCTET_LENGTH(payload)) AS payload_bytes FROM nic_user_data WHERE namespace='settlement-state'")->fetch(PDO::FETCH_ASSOC);
if((int)$statistics['accounts']!==$accounts)throw new RuntimeException('Testbestand nicht vollständig.');
unset($GLOBALS['nic_db']);
$db=null;
$directory=sys_get_temp_dir().'/nic-scale-'.bin2hex(random_bytes(6));
if(!mkdir($directory,0700))throw new RuntimeException('Testverzeichnis fehlt.');
$pids=[];
$completed=[];
try{
    $start=hrtime(true);
    for($worker=0;$worker<16;$worker++){
        $pid=pcntl_fork();
        if($pid===-1)throw new RuntimeException('Lasttest konnte Worker nicht starten.');
        if($pid===0){
            $result=scale_worker($worker,$accounts,$operations,$template);
            if(file_put_contents($directory.'/'.$worker,json_encode($result,JSON_THROW_ON_ERROR))===false)exit(1);
            exit(0);
        }
        $pids[$worker]=$pid;
    }
    $results=[];
    foreach($pids as $worker=>$pid){
        if(pcntl_waitpid($pid,$status)!==$pid)throw new RuntimeException('Lasttest konnte Worker nicht abfragen.');
        $completed[$pid]=true;
        if(!pcntl_wifexited($status)||pcntl_wexitstatus($status)!==0)throw new RuntimeException('Lasttest-Worker fehlgeschlagen.');
        $results[]=json_decode(file_get_contents($directory.'/'.$worker),true,64,JSON_THROW_ON_ERROR);
    }
    $seconds=(hrtime(true)-$start)/1000000000;
    $accepted=count(array_filter($results,static fn($result)=>$result['hotKeyAccepted']));
    if($accepted!==1)throw new RuntimeException('Parallele Revision wurde mehrmals übernommen oder vollständig verworfen.');
    echo json_encode([
        'database'=>$version,'registered_accounts'=>$accounts,'contacts'=>$accounts*20,'properties'=>$accounts*5,
        'units'=>$accounts*10,'leases'=>$accounts*10,'meters'=>$accounts*10,'readings'=>$accounts*20,'terms'=>$accounts*10,
        'stored_payload_bytes'=>(int)$statistics['payload_bytes'],'seed_seconds'=>round($seedSeconds,2),
        'workers'=>count($pids),'duration_seconds'=>round($seconds,2),'operations_per_second'=>round(count($pids)*$operations/$seconds,1),
        'read'=>scale_latency(array_merge(...array_column($results,'read'))),'write'=>scale_latency(array_merge(...array_column($results,'write'))),
        'concurrent_same_revision_writes'=>count($pids),'accepted_same_revision_writes'=>$accepted,
    ],JSON_PRETTY_PRINT|JSON_THROW_ON_ERROR)."\n";
}finally{
    foreach($pids as $pid)if(!isset($completed[$pid]))pcntl_waitpid($pid,$status);
    foreach(glob($directory.'/*')?:[] as $file)unlink($file);
    rmdir($directory);
}
