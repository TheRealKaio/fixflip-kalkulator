<?php
declare(strict_types=1);
// Only injected into the disposable, loopback HTTP API copy by the test runner.
// The trace contains route/operation/table only, never raw SQL, arguments or rows.
function nic_ci_trace_query(string $sql): void {
    if(PHP_SAPI==='cli')return; // setup/migration/maintenance CLI is not API evidence
    if(PHP_SAPI!=='cli-server'||getenv('NIC_DISPOSABLE_DB')!=='1'||($_SERVER['REMOTE_ADDR']??'')!=='127.0.0.1')throw new RuntimeException('Test trace forbidden');
    $file=getenv('NIC_TEST_SQL_TRACE');
    if(!is_string($file)||$file==='')throw new RuntimeException('Test trace unavailable');
    $route=$_GET['r']??'health';
    if(!is_string($route)||!preg_match('/^[a-z-]+$/D',$route))return;
    if(!preg_match('/^\s*(SELECT|UPDATE|INSERT|DELETE)\b/i',$sql,$op))return;
    $kind=strtoupper($op[1]);
    $tables=[];
    if($kind!=='SELECT'){
        $prefix=match($kind){'INSERT'=>'INSERT(?:\s+IGNORE)?\s+INTO','DELETE'=>'DELETE\s+FROM','UPDATE'=>'UPDATE'};
        if(preg_match('/^\s*'.$prefix.'\s+`?(nic_[a-z_]+)`?\b/i',$sql,$target))$tables[$target[1]]=$kind;
    }
    preg_match_all('/\b(?:FROM|JOIN)\s+`?(nic_[a-z_]+)`?\b/i',$sql,$read);
    foreach($read[1] as $table)$tables[$table]??='SELECT';
    foreach($tables as $table=>$operation){
        $line=json_encode([$route,$operation,$table],JSON_THROW_ON_ERROR)."\n";
        if(file_put_contents($file,$line,FILE_APPEND|LOCK_EX)!==strlen($line))throw new RuntimeException('Test trace could not be written');
    }
}
