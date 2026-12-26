<?php
declare(strict_types=1);
// Maintenance-only operator utility. Never a public API route.
if(PHP_SAPI!=='cli'){http_response_code(404);exit(1);}
require_once __DIR__.'/app.php';

function reset_retired_fields(mixed $value): int {
    if(!is_array($value))return 0;
    $count=0;
    foreach($value as $key=>$child){
        if(in_array($key,['wealthBasis','wealth_basis','acquiredOn','propertyValueDate','propertyValueCents'],true))$count++;
        $count+=reset_retired_fields($child);
    }
    return $count;
}
function reset_legacy_counts(array $draft): array {
    $counts=[];foreach(['contacts','objects','units','leases'] as $key)$counts[$key]=count((array)($draft[$key]??[]));
    $counts['meters']=$counts['readings']=$counts['terms']=0;
    foreach(array_merge($draft['objects']??[],$draft['units']??[]) as $entity)foreach($entity['meters']??[] as $meter){$counts['meters']++;$counts['readings']+=count($meter['readings']??[]);}
    foreach($draft['leases']??[] as $lease){
        $counts['terms']+=count($lease['periods']??[]);
        foreach($lease['residents']??[] as $resident)$counts['terms']+=count($resident['shortTerm']['terms']??[]);
    }
    return $counts;
}

function reset_owner_inventory(PDO $db,string $owner,string $email): array {
    $account=nic_query($db,'SELECT id,email,role,status,verified_at FROM nic_users WHERE id=?',[$owner])->fetch(PDO::FETCH_ASSOC);
    if(!$account||!hash_equals($account['email'],$email)||$account['status']!=='active'||!$account['verified_at'])
        throw new RuntimeException('Approved owner does not match an active verified account.');
    $state=nic_query($db,"SELECT payload,revision FROM nic_user_data WHERE user_id=? AND namespace='settlement-state'",[$owner])->fetch(PDO::FETCH_ASSOC);
    $payload=$state?json_decode($state['payload'],true,64,JSON_THROW_ON_ERROR):['values'=>[]];
    if(!is_array($payload)||!is_array($payload['values']??null)||array_diff(array_keys($payload),['values','deletedContacts','deletedMasterRecords']))throw new RuntimeException('Invalid or unknown settlement state.');
    $values=$payload['values'];$draft=$values['nic-settlement-draft-v1']??null;
    $empty=['modelVersion'=>2,'contactVersion'=>1,'contacts'=>(object)[],'objects'=>[],'units'=>[],'leases'=>[],'fields'=>(object)[],'rows'=>[]];
    $draftData=json_decode($draft??nic_backup_json($empty),true,64,JSON_THROW_ON_ERROR);
    $retired=['draft'=>reset_retired_fields($draftData),'backup'=>reset_retired_fields(json_decode($values['nic-settlement-draft-v1-backup-v1']??'{}',true,64,JSON_THROW_ON_ERROR))];
    if(($draftData['modelVersion']??null)!==2||($draftData['contactVersion']??null)!==1){
        $counts=reset_legacy_counts($draftData);
        $counts['settlements']=count(json_decode($values['nic-settlement-archive-v1']??'[]',true,64,JSON_THROW_ON_ERROR));
        return ['summary'=>['owner'=>$owner,'role'=>$account['role'],'revision'=>(int)($state['revision']??0),'records'=>$counts,'documents'=>nic_query($db,'SELECT kind,COUNT(*) AS total FROM nic_user_documents WHERE user_id=? GROUP BY kind',[$owner])->fetchAll(PDO::FETCH_KEY_PAIR),'retiredFields'=>$retired,'legacy'=>true,'applyAvailable'=>false]];
    }
    $model=nic_validate_versioned_contact_draft($draft??nic_backup_json($empty));
    if(($model->modelVersion??null)!==2||($model->contactVersion??null)!==1)throw new RuntimeException('Current version 2 / contact version 1 required.');
    $ids=nic_master_draft_ids($model);
    [$ids['settlements'],$pdfs]=nic_archived_settlement_inventory($payload);
    $contactIds=array_keys((array)$model->contacts);
    $prior=$payload['deletedMasterRecords']??[];
    if(!is_array($prior)||array_diff(array_keys($prior),nic_master_record_types()))throw new RuntimeException('Invalid master deletion registry.');
    $master=[];
    foreach($ids as $type=>$records){
        $previous=nic_contact_migration_list($prior[$type]??[],'Master deletion registry');
        foreach($previous as $id)if(!is_string($id)||$id===''||strlen($id)>512)throw new RuntimeException('Invalid deletion registry ID.');
        $all=array_values(array_unique(array_merge($previous,array_map('strval',array_keys($records)))));
        if($all)$master[$type]=$all;
    }
    $previousContacts=nic_contact_migration_list($payload['deletedContacts']??[],'Contact deletion registry');
    foreach(array_merge($previousContacts,$contactIds) as $id)if(!nic_valid_contact_id($id))throw new RuntimeException('Invalid contact ID.');
    $keep=['nic-settlement-letter-template-v1','nic-settlement-letter-format-v1','nic-settlement-heating-catalog-v1','nic-settlement-statistics-v1','nic-settlement-custom-positions-v1','nic-settlement-default-mail-method-v1','nic-settlement-default-cc-v1'];
    $drop=['nic-settlement-draft-v1','nic-settlement-draft-v1-backup-v1','nic-settlement-archive-v1','nic-settlement-import-logs-v1'];
    $retained=[];
    foreach($values as $key=>$value){
        if(!is_string($value))throw new RuntimeException('Invalid settlement value.');
        if(in_array($key,$keep,true))$retained[$key]=$value;
        elseif(!in_array($key,$drop,true)&&!str_starts_with($key,'nic-import-map-v2:'))throw new RuntimeException('Unknown settlement value; review explicitly.');
    }
    $retained['nic-settlement-draft-v1']=nic_backup_json($empty);
    $retained['nic-settlement-archive-v1']='[]';
    $next=$payload;$next['values']=$retained;
    $next['deletedContacts']=array_values(array_unique(array_merge($previousContacts,$contactIds)));
    $next['deletedMasterRecords']=$master;
    $registries=nic_document_tombstones($db,$owner);
    $docs=nic_query($db,"SELECT kind,document_key,OCTET_LENGTH(binary_data) AS bytes,SHA2(binary_data,256) AS digest,SHA2(metadata,256) AS metadata_digest FROM nic_user_documents WHERE user_id=? ORDER BY kind,document_key",[$owner])->fetchAll(PDO::FETCH_ASSOC);
    $remove=[];$counts=[];
    foreach($docs as $doc){
        $kind=$doc['kind'];$key=$doc['document_key'];
        if(!in_array($kind,['logos','attachments','pdfs','contactdocs','objectdocs'],true)||!nic_document_key_valid($key))throw new RuntimeException('Unknown document type or ID.');
        $counts[$kind]=($counts[$kind]??0)+1;
        if($kind!=='logos')$remove[]=[$kind,$key];
    }
    foreach(array_keys($pdfs) as $key){
        if(!nic_document_key_valid($key))throw new RuntimeException('Invalid archived PDF ID.');
        if(!in_array(['pdfs',$key],$remove,true))$remove[]=['pdfs',$key]; // preserve absent reference as a tombstone
    }
    $logs=nic_query($db,"SELECT namespace,revision,SHA2(payload,256) AS digest FROM nic_user_data WHERE user_id=? AND namespace LIKE 'settlement-mail-log-%' ORDER BY namespace",[$owner])->fetchAll(PDO::FETCH_ASSOC);
    $proof=hash('sha256',nic_backup_json([$account,$state,$docs,$registries,$logs]));
    return ['summary'=>['owner'=>$owner,'role'=>$account['role'],'revision'=>(int)($state['revision']??0),'records'=>['contacts'=>count($contactIds)]+array_map('count',$ids),'documents'=>$counts,'documentTombstonesToAdd'=>count($remove),'mailLogsRetained'=>count($logs),'planHash'=>$proof,'retiredFields'=>$retired,'legacy'=>false,'applyAvailable'=>true],
        'next'=>$next,'remove'=>$remove,'state'=>$state,'docs'=>$docs];
}

// Build a byte-exact digest of every durable table except the intentional audit
// append. Include provider credentials in the scope check, but never output them.
function reset_table_rows(PDO $db,array $spec,string $table): array {
    $cols=array_column($spec['columns'],'COLUMN_NAME');$pk=[];
    foreach($spec['keys'] as $key)if($key['CONSTRAINT_NAME']==='PRIMARY')$pk[]=nic_backup_identifier($key['COLUMN_NAME']);
    if(!$pk)throw new RuntimeException('Table has no primary key.');
    $stmt=nic_query($db,'SELECT '.implode(',',array_map('nic_backup_identifier',$cols)).' FROM '.nic_backup_identifier($table).' ORDER BY '.implode(',',$pk));
    $rows=[];$bytes=0;
    while($row=$stmt->fetch(PDO::FETCH_NUM)){
        $row=array_map(static fn($v)=>$v===null?null:base64_encode((string)$v),$row);
        $bytes+=strlen(nic_backup_json($row));if($bytes>64000000)throw new RuntimeException('Inventory size exceeds supported backup limit.');
        $rows[]=$row;
    }
    return $rows;
}
function reset_protected_digest(PDO $db,array $schema,string $owner): string {
    $hashes=[];
    foreach($schema as $table=>$spec){
        if($table==='nic_audit')continue;
        $rows=reset_table_rows($db,$spec,$table);$columns=array_column($spec['columns'],'COLUMN_NAME');
        if(in_array($table,['nic_user_data','nic_user_documents'],true)){
            $user=array_search('user_id',$columns,true);$key=array_search($table==='nic_user_data'?'namespace':'kind',$columns,true);
            $removed=$table==='nic_user_data'?['settlement-state',NIC_DOCUMENT_DELETIONS]:['pdfs','attachments','contactdocs','objectdocs'];
            $rows=array_values(array_filter($rows,static fn($r)=>$r[$user]!==base64_encode($owner)||!in_array(base64_decode($r[$key],true),$removed,true)));
        }
        $hashes[$table]=hash('sha256',nic_backup_json($rows));
    }
    return hash('sha256',nic_backup_json($hashes));
}
function reset_verify_snapshot(PDO $db,array $snapshot,bool $allowAuditAppend): array {
    $schema=nic_backup_schema($db);nic_backup_validate($snapshot,$schema);$bytes=0;
    foreach($schema as $table=>$spec){
        if($spec['class']==='temporary'||($allowAuditAppend&&$table==='nic_audit'))continue;
        $rows=nic_backup_rows($db,$table,$spec,$bytes);
        if(!hash_equals($snapshot['tables'][$table]['sha256'],hash('sha256',nic_backup_json($rows))))throw new RuntimeException('Backup / database mismatch: '.$table);
    }
    return $schema;
}
function reset_apply(PDO $db,string $owner,string $email,string $planHash,array $snapshot): array {
    $db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');$db->beginTransaction();
    try{
        if(!nic_query($db,'SELECT id FROM nic_users WHERE id=? FOR UPDATE',[$owner])->fetchColumn())throw new RuntimeException('Test account unavailable.');
        $schema=reset_verify_snapshot($db,$snapshot,true);
        $inventory=reset_owner_inventory($db,$owner,$email);
        if(!($inventory['summary']['applyAvailable']??false)||!hash_equals($inventory['summary']['planHash'],$planHash))throw new RuntimeException('Approved plan changed or old data must be migrated.');
        $protected=reset_protected_digest($db,$schema,$owner);
        foreach($inventory['remove'] as [$kind,$key])nic_delete_owned_document($db,$owner,$kind,$key);
        nic_document_tombstones_extend($db,$owner,$inventory['remove']);
        $next=nic_backup_json($inventory['next']);
        if($inventory['state']){
            $updated=nic_query($db,"UPDATE nic_user_data SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND namespace='settlement-state' AND revision=?",[$next,nic_now(),$owner,$inventory['state']['revision']]);
            if($updated->rowCount()!==1)throw new RuntimeException('Revision changed.');
        }else nic_query($db,'INSERT INTO nic_user_data(user_id,namespace,payload,revision,updated_at) VALUES (?,?,?,?,?)',[$owner,'settlement-state',$next,1,nic_now()]);
        $after=reset_owner_inventory($db,$owner,$email);
        if(array_sum($after['summary']['records'])!==0||array_sum(array_diff_key($after['summary']['documents'],['logos'=>true]))!==0)
            throw new RuntimeException('Unexpected remaining accounting records.');
        $stored=nic_query($db,"SELECT payload,revision FROM nic_user_data WHERE user_id=? AND namespace='settlement-state'",[$owner])->fetch(PDO::FETCH_ASSOC);
        if(!$stored||!hash_equals($next,$stored['payload'])||(int)$stored['revision']!==(int)($inventory['state']['revision']??0)+1)throw new RuntimeException('Reset state or revision differs.');
        $tombstones=nic_document_tombstones($db,$owner);
        foreach($inventory['remove'] as [$kind,$key])if(!isset($tombstones[$kind][$key]))throw new RuntimeException('Missing deletion register.');
        if(!hash_equals($protected,reset_protected_digest($db,$schema,$owner)))throw new RuntimeException('Unrelated records changed.');
        nic_audit($db,null,'settlement-test-owner-reset',$owner);
        $db->commit();return $after['summary'];
    }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}

function reset_cli(array $argv): void {
    if(!stream_isatty(STDIN)||!stream_isatty(STDOUT))throw new RuntimeException('Interactive CLI required.');
    $apply=($argv[1]??'')==='apply';
    if($apply)array_splice($argv,1,1);
    if(count($argv)!==($apply?7:4)||!preg_match('/^[a-f0-9]{32}$/D',$argv[2]??'')||!filter_var($argv[3]??'',FILTER_VALIDATE_EMAIL))
        throw new RuntimeException('Usage: php settlement-reset.php EXPECTED_DB OWNER_ID OWNER_EMAIL | apply EXPECTED_DB OWNER_ID OWNER_EMAIL PLAN_HASH BACKUP_JSON ISOLATED_TARGET_CONFIG');
    $c=nic_config();
    if(!hash_equals($c['db']['name'],$argv[1]))throw new RuntimeException('Unexpected database.');
    $db=nic_db($c);
    if($apply){
        if(!nic_maintenance_active()||is_file(nic_restore_journal_path()))throw new RuntimeException('Maintenance must be active and no restore may be pending.');
        $lock=nic_maintenance_lock(true);if($lock===false)throw new RuntimeException('Requests in progress; retry.');
        try {
            if(!nic_maintenance_active()||is_file(nic_restore_journal_path()))throw new RuntimeException('Maintenance must remain active.');
            if(!preg_match('/^[a-f0-9]{64}$/D',$argv[4])||!is_file($argv[5])||filesize($argv[5])>115000000||!is_file($argv[6]))throw new RuntimeException('Verified backup and isolated configuration required.');
            $target=require $argv[6];
            if(!is_array($target)||!isset($target['db'])||$target['db']['name']===$c['db']['name']||$target['db']['user']===$c['db']['user']||!hash_equals($c['pepper'],$target['pepper']??''))throw new RuntimeException('Separate restored database and credentials required.');
            echo "Backup passphrase: ";system('stty -echo',$status);if($status!==0)throw new RuntimeException('Cannot hide password.');
            try{$pass=rtrim((string)fgets(STDIN),"\r\n");}finally{system('stty echo');echo "\n";}
            $snapshot=nic_backup_open(json_decode(file_get_contents($argv[5]),true,64,JSON_THROW_ON_ERROR),$pass);unset($pass);
            $isolated=nic_db($target);
            if(nic_query($isolated,'SELECT DATABASE()')->fetchColumn()!==$target['db']['name'])throw new RuntimeException('Wrong restore target.');
            $isolated->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
            $isolated->exec('START TRANSACTION READ ONLY');
            try{reset_verify_snapshot($isolated,$snapshot,false);}finally{$isolated->exec('ROLLBACK');}
            $phrase='RESET TEST OWNER '.$argv[2].' IN '.$argv[1];
            echo "Restored backup verified. Type ".$phrase.": ";
            if(trim((string)fgets(STDIN))!==$phrase)throw new RuntimeException('Cancelled.');
            echo nic_backup_json(reset_apply($db,$argv[2],strtolower($argv[3]),$argv[4],$snapshot))."\n";
            echo "Target accounting reset committed. Maintenance remains active.\n";
        }finally{flock($lock,LOCK_UN);fclose($lock);}
        return;
    }
    $db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    $db->exec('START TRANSACTION READ ONLY');
    try{
        $inventory=reset_owner_inventory($db,$argv[2],strtolower($argv[3]));
        $inventory['summary']['database']=$argv[1];
        $inventory['summary']['accountCounts']=nic_query($db,'SELECT role,status,COUNT(*) AS total FROM nic_users GROUP BY role,status')->fetchAll(PDO::FETCH_ASSOC);
        $inventory['summary']['schema']=array_map(static fn($s)=>['class'=>$s['class'],'columns'=>array_map(static fn($c)=>['name'=>$c['COLUMN_NAME'],'type'=>$c['COLUMN_TYPE'],'extra'=>$c['EXTRA']],$s['columns'])],nic_backup_schema($db));
        echo json_encode($inventory['summary'],JSON_PRETTY_PRINT|JSON_THROW_ON_ERROR)."\n";
    }finally{$db->exec('ROLLBACK');}
}

if(realpath($_SERVER['SCRIPT_FILENAME']??'')===__FILE__){
    try{reset_cli($argv);}catch(Throwable $e){fwrite(STDERR,"Reset operation refused: ".$e->getMessage()."\n");exit(1);}
}
