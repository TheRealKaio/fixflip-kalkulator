<?php
declare(strict_types=1);
require __DIR__.'/../webspace/immocheck-private/app.php';

$check=static function(bool $ok,string $label): void {
    if(!$ok)throw new RuntimeException($label);
};
$record=['status'=>'financed','principalCents'=>15000000,'monthlyRateCents'=>97511,'monthlyInterestCents'=>60000,'annualDepreciationCents'=>null];
$noLoan=['status'=>'unfinanced','principalCents'=>null,'monthlyRateCents'=>null,'monthlyInterestCents'=>null,'annualDepreciationCents'=>0];
$check(nic_property_financing_valid($record),'Valid credit was rejected');
$check(nic_property_financing_valid($noLoan),'Explicit non-financed with 0 AfA was rejected');
foreach([
    ['monthlyRateCents'=>-1],['monthlyInterestCents'=>97512],['monthlyRateCents'=>null],
    ['annualDepreciationCents'=>1000000000000],['principalCents'=>'123'],['status'=>'maybe'],['futureField'=>null],
] as $patch)$check(!nic_property_financing_valid(array_replace($record,$patch)),'Invalid financing: '.json_encode($patch));
$check(!nic_property_financing_valid(array_replace($noLoan,['monthlyInterestCents'=>0])),'Unfinanced loan fields must be blank');

$wrap=static fn(array $draft)=>['values'=>['nic-settlement-draft-v1'=>json_encode($draft,JSON_THROW_ON_ERROR)]];
$model=['objects'=>[['id'=>'object','financing'=>[2024=>$record,2025=>$noLoan]]],
    'units'=>[['id'=>'unit','objectId'=>'object','financing'=>[2026=>$noLoan]]]];
$sorted=static function($r){ksort($r);return $r;};
$extracted=nic_settlement_financing_records($wrap($model));
$check($extracted===['objects'=>['object'=>['parent'=>null,'years'=>[2024=>$sorted($record),2025=>$sorted($noLoan)]]],
    'units'=>['unit'=>['parent'=>'object','years'=>[2026=>$sorted($noLoan)]]]],'Wrong associations, cent values or years');
$check(nic_settlement_financing_records([])===['objects'=>[],'units'=>[]],'Legacy state was rejected');
foreach([
 ['objects'=>[['id'=>'object'],['id'=>'object','financing'=>[2026=>$record]]]],
 ['objects'=>[['id'=>'object','financing'=>[999=>$record]]]],
 ['objects'=>[['id'=>'object','financing'=>null]]],
 ['units'=>[['id'=>'unit','objectId'=>'foreign','financing'=>[2026=>$record]]]],
] as $patch)$check(nic_settlement_financing_records($wrap(array_replace($model,$patch)))===null,'Invalid financing ownership or history accepted');
$profile=array_replace($record,['startYear'=>2019,'monthlyRateCents'=>null]);
$check(nic_property_financing_valid($profile,true),'Partial active finance profile rejected');
$check(!nic_property_financing_valid($profile),'Profile used as a legacy record');
$check(!nic_property_financing_valid(array_replace($profile,['startYear'=>'2019']),true),'Text start year accepted');
$check(!nic_property_financing_valid(array_replace($profile,['monthlyRateCents'=>1]),true),'Interest above rate accepted');
$check(nic_property_financing_valid(array_replace($profile,['startMonth'=>7,'termMonths'=>180]),true),'Month and term rejected');
$check(!nic_property_financing_valid(array_replace($profile,['startMonth'=>13]),true),'Invalid start month accepted');
$check(!nic_property_financing_valid(array_replace($profile,['termMonths'=>0]),true),'Invalid term accepted');
$check(!nic_property_financing_valid(array_replace($profile,['termMonths'=>'180']),true),'Text term accepted');
$loan=['id'=>'loan-a','name'=>'Kaufkredit','start'=>'2020-01-01','end'=>'','termMonths'=>360,'principalCents'=>15000000,
    'undatedSpecialRepaymentCents'=>100000,'undatedSpecialRepaymentYear'=>2026,
    'terms'=>[['id'=>'term-a','validFrom'=>'2020-01-01','monthlyRateCents'=>60000,'monthlyInterestCents'=>20000],
              ['id'=>'term-b','validFrom'=>'2026-07-01','monthlyRateCents'=>75000,'monthlyInterestCents'=>26000]],
    'annualValues'=>[['id'=>'annual-a','year'=>2025,'interestCents'=>240000,'principalCents'=>480000,'specialRepaymentCents'=>500000]]];
$portfolio=['status'=>'financed','annualDepreciationCents'=>240000,'loans'=>[$loan]];
$check(nic_property_financing_valid($portfolio,true),'Valid loan history rejected');
$anchored=$portfolio;$anchored['loans'][0]['terms'][1]['openingBalanceCents']=6000000;
$check(nic_property_financing_valid($anchored,true),'Valid refinance opening balance rejected');
foreach([-1,'6000000',2.5] as $invalidBalance){
    $bad=$anchored;$bad['loans'][0]['terms'][1]['openingBalanceCents']=$invalidBalance;
    $check(!nic_property_financing_valid($bad,true),'Invalid opening balance accepted');
}
$bad=$anchored;$bad['loans'][0]['terms'][0]['openingBalanceCents']=8000000;
$check(!nic_property_financing_valid($bad,true),'Opening balance on original term accepted');
$zero=$anchored;$zero['loans'][0]['terms'][1]['openingBalanceCents']=0;
$check(nic_property_financing_valid($zero,true),'Zero balance rejected');

$independent=array_replace($loan,['id'=>'independent','name'=>'Förderdarlehen','kind'=>'subsidized','start'=>'2025-01-01','end'=>'2034-12-31','termMonths'=>120,
    'principalCents'=>2000000,'specialRepaymentCents'=>500000,'undatedSpecialRepaymentCents'=>null,'undatedSpecialRepaymentYear'=>null,
    'terms'=>[['id'=>'term-independent','validFrom'=>'2025-01-01','monthlyRateCents'=>15000,'monthlyInterestCents'=>5000]],'annualValues'=>[]]);
$separate=array_replace($portfolio,['loans'=>[$loan,$independent]]);
$check(nic_property_financing_valid($separate,true),'Parallel independent loan rejected');
foreach([['kind'=>'unknown'],['specialRepaymentCents'=>-1],['specialRepaymentCents'=>2000001],['kind'=>null]] as $patch)
    $check(!nic_property_financing_valid(array_replace($portfolio,['loans'=>[array_replace($independent,$patch)]]),true),'Invalid independent credit accepted');
$independentModel=$model;$independentModel['objects'][0]['financingProfile']=$separate;
$check(nic_settlement_financing_records($wrap($independentModel))['objects']['object']['profile']===$sorted($separate),'Independent loan values lost');
$check(!nic_property_financing_valid($portfolio),'History admitted as old annual financing');
foreach([['end'=>'2019-12-31'],['start'=>'2020-02-31'],['undatedSpecialRepaymentCents'=>-1],['undatedSpecialRepaymentYear'=>2019],['terms'=>[$loan['terms'][0],$loan['terms'][0]]],['annualValues'=>[$loan['annualValues'][0],$loan['annualValues'][0]]]] as $patch)
    $check(!nic_property_financing_valid(array_replace($portfolio,['loans'=>[array_replace($loan,$patch)]]),true),'Invalid history accepted');
$historyModel=$model;$historyModel['objects'][0]['financingProfile']=$portfolio;
$check(nic_settlement_financing_records($wrap($historyModel))['objects']['object']['profile']===$sorted($portfolio),'Loan history or original amounts lost');
$model['objects'][0]['financingProfile']=$profile;
$model['units'][0]['financingProfile']=null;
$extracted=nic_settlement_financing_records($wrap($model));
$check($extracted['objects']['object']['profile']===$sorted($profile),'Active profile not extracted');
$check(array_key_exists('profile',$extracted['units']['unit'])&&$extracted['units']['unit']['profile']===null,'Explicit deletion lost');
$check($extracted['objects']['object']['years'][2024]===$sorted($record),'Legacy history lost');
// Retired master-data fields in old account backups must not interfere with financing.
$old=$model;$old['objects'][0]['wealthBasis']=['valueCents'=>16000000,'date'=>'2025-08-01','acquiredOn'=>'2025-08-01'];
$old['units'][0]['wealthBasis']=['valueCents'=>'invalid'];
$check(nic_settlement_financing_records($wrap($old))===$extracted,'Retired fields must not affect financing records');
// Inert legacy fields may be removed from active masters without touching the
// current heating master, meter records, financing or any archived snapshot.
$retired=['objects'=>[['id'=>'object','heating'=>['broken historic meter reference'],'heatingPeriods'=>null,'wealthBasis'=>['valueCents'=>456]]],
          'units'=>[['id'=>'unit','wealthBasis'=>['valueCents'=>123]]]];
$clean=['objects'=>[['id'=>'object']],'units'=>[['id'=>'unit']]];
$check(nic_retired_master_fields_unchanged($wrap($clean),$wrap($retired)),'Removal of extinct data refused');
$check(nic_retired_master_fields_unchanged($wrap($retired),$wrap($retired)),'Untouched legacy data refused');
$check(!nic_retired_master_fields_unchanged($wrap($retired),$wrap($clean)),'Retired fields may be reintroduced');
$changed=$retired;$changed['units'][0]['wealthBasis']['valueCents']=321;
$check(!nic_retired_master_fields_unchanged($wrap($changed),$wrap($retired)),'Retired value may be changed');
$partial=$retired;unset($partial['objects'][0]['heatingPeriods']);
$check(nic_retired_master_fields_unchanged($wrap($partial),$wrap($retired)),'Partial cleanup refused');
echo "PASS: retired master fields are removal-only, even for malformed historical data\n";
echo "PASS: PHP financing amounts, statuses, years, object ownership and legacy payload compatibility\n";

$exact=array_replace($independent,['principalCents'=>1200000,'specialRepaymentCents'=>null,'start'=>'2026-01-01','end'=>'2026-12-31','termMonths'=>12,
 'terms'=>[['id'=>'term-independent','validFrom'=>'2026-01-01','monthlyRateCents'=>100000,'monthlyInterestCents'=>0]]]);
$over=array_replace($exact,['specialRepaymentCents'=>100000]);
$check(!nic_model_loan_overpaid($exact),'Exact payoff rejected');
$check(nic_model_loan_overpaid($over),'Model overpayment accepted');
$check(!nic_model_loan_overpaid(array_replace($over,['principalCents'=>1400000])),'Positive remaining debt rejected');
$partial=array_replace($exact,['start'=>'2025-11-30','end'=>'2026-02-01','principalCents'=>206560,'terms'=>[['id'=>'term-independent','validFrom'=>'2025-11-30','monthlyRateCents'=>100000,'monthlyInterestCents'=>0]]]);
// 1/30 + 1 + 1 + 1/28 months, with separate annual rounding.
$check(!nic_model_loan_overpaid(array_replace($partial,['principalCents'=>206904])),'Partial-month payoff rejected');
$check(nic_model_loan_overpaid(array_replace($partial,['principalCents'=>206903])),'Cent-level partial-month overpayment accepted');
$check(!nic_model_loan_overpaid(array_replace($over,['annualValues'=>[['year'=>2026,'principalCents'=>1200000]]])),'Historical bank figures blocked');
$records=static fn($l)=>['objects'=>['object'=>['profile'=>['loans'=>[$l]]]],'units'=>[]];
$check(nic_changed_model_loan_overpaid($records($over),$records($exact)),'New overpayment not rejected');
$check(!nic_changed_model_loan_overpaid($records($over),$records($over)),'Unchanged stored overpayment blocked');
$check(!nic_changed_model_loan_overpaid($records(array_replace($over,['name'=>'Other name'])),$records($over)),'Nonmonetary edit blocked');
$check(!nic_changed_model_loan_overpaid($records($exact),$records($over)),'Correction blocked');
$check(nic_changed_model_loan_overpaid($records($over),['objects'=>[],'units'=>[]]),'New independent overpaid loan accepted');
echo "PASS: exact payoff and modeled overpayment, historical record preservation\n";
