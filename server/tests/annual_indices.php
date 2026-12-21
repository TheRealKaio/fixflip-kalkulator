<?php
declare(strict_types=1);
require __DIR__.'/../webspace/immocheck-private/annual-indices.php';

function check(bool $condition, string $message): void {
    if(!$condition)throw new RuntimeException($message);
}
function series(string $table, int $year, string $last='98,0'): string {
    $header="statistics_code;time_code;time;1_variable_attribute_code;value;value_variable_label\n";
    $stat=substr($table,0,5);
    $rent=$stat==='61111';
    $label=$rent?'Verbraucherpreisindex für Deutschland':'Häuserpreisindex';
    $attribute=$rent?'CC13-73':'DG';
    return $header."$stat;JAHR;".($year-1).";$attribute;100,0;$label\n".
        "$stat;JAHR;$year;$attribute;$last;$label\n".
        "$stat;JAHR;".($year+1).";$attribute;300;$label\n".
        "$stat;MONAT;$year;$attribute;400;$label\n".
        ($rent?"$stat;JAHR;$year;CC13-0411;999;$label\n":'');
}

$dir=sys_get_temp_dir().'/nic-genesis-test-'.bin2hex(random_bytes(6));
if(!mkdir($dir,0700))throw new RuntimeException('Fixture unavailable');
$path=$dir.'/cache.json';
try{
    $year=(int)(new DateTimeImmutable('now',new DateTimeZone('Europe/Berlin')))->format('Y')-1;
    $token=str_repeat('t',32);
    check(nic_genesis_read($path)['status']==='unavailable','Absent cache status');
    $requests=[];
    nic_genesis_refresh($path,$token,static function($table,$token,$year)use(&$requests){
        $requests[]=$table;
        return series($table,$year);
    });
    check($requests===['61262-0001','61111-0005'],'Correct annual tables');
    $original=nic_genesis_read($path);
    check($original['property'][$year]['rate']===-2&&$original['rent'][$year]['rate']===-2,'Annual rates');
    check(!isset($original['property'][$year+1]),'Incomplete year excluded');
    check($original['rent'][$year-1]['rate']===null,'First rate has no denominator');
    $older=json_decode(file_get_contents($path),true);
    $older['updatedAt']=gmdate(DATE_ATOM,time()-4*86400);
    file_put_contents($path,json_encode($older));
    foreach([static fn()=>throw new RuntimeException('Network timeout'),static fn()=>'{"Status":{"Code":101}}'] as $bad){
        try{nic_genesis_refresh($path,$token,$bad);}
        catch(RuntimeException $error){
            $cached=nic_genesis_read($path);
            check($cached['status']==='stale'&&$cached['property']===$original['property'],'Retain last complete snapshot');
            continue;
        }
        throw new RuntimeException('Bad response accepted');
    }
    nic_genesis_refresh($path,$token,static fn($table,$token,$year)=>series($table,$year,'103,0 p'));
    $revision=nic_genesis_read($path);
    check($revision['property'][$year]['rate']===3&&$revision['property'][$year]['status']==='provisional','Revision recalculates rates');
    check($revision['status']==='current','Successful refresh restores current status');
    echo "GENESIS annual series, revision and cache fallback passed.\n";
}finally{
    foreach(glob($dir.'/*') as $file)unlink($file);
    rmdir($dir);
}
