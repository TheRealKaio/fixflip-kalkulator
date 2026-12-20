<?php
declare(strict_types=1);
require dirname(__DIR__).'/webspace/immocheck-private/app.php';

function docsCheck(bool $condition,string $message): void {
    if(!$condition)throw new RuntimeException($message);
}
function rejectDocumentInvalid(Closure $operation,string $expected): void {
    try{$operation();}
    catch(InvalidArgumentException $error){
        docsCheck(str_contains($error->getMessage(),$expected),$error->getMessage());
        return;
    }
    throw new RuntimeException('Invalid document state was accepted.');
}
$payload='{"pdfs":["old-id","042"],"contactdocs":["individual-doc"]}';
$registry=nic_document_tombstones_parse($payload);
docsCheck(isset($registry['pdfs']['old-id'],$registry['pdfs']['042'],$registry['contactdocs']['individual-doc']),'Approved ID unexpectedly lost.');
foreach(['{"logos":["current"]}','{"pdfs":["../x"]}','{"other":[]}','{"pdfs":{"id":true}}'] as $invalid)
    rejectDocumentInvalid(fn()=>nic_document_tombstones_parse($invalid),'Dokument-Löschregister');
$state=static fn(array $records)=>['values'=>['nic-settlement-archive-v1'=>json_encode($records,JSON_THROW_ON_ERROR)]];
nic_document_archive_guard($state([['id'=>'new','pdfId'=>'new-pdf']]),$registry);
rejectDocumentInvalid(fn()=>nic_document_archive_guard($state([['id'=>'same','history'=>[['pdfId'=>'old-id']]]]),$registry),'gelöschtes Original-PDF');

$columns=static fn(...$names)=>['columns'=>array_map(static fn($v)=>['COLUMN_NAME'=>$v],$names)];
$encode=static fn(...$values)=>array_map('base64_encode',$values);
$fixture=['schema'=>[
    'nic_user_data'=>$columns('user_id','namespace','payload'),
    'nic_user_documents'=>$columns('user_id','kind','document_key'),
], 'tables'=>[
    'nic_user_data'=>['rows'=>[
        $encode('one',NIC_DOCUMENT_DELETIONS,$payload),
        $encode('two','settlement-state',json_encode($state([['id'=>'other','pdfId'=>'old-id']]),JSON_THROW_ON_ERROR)),
    ]],
    'nic_user_documents'=>['rows'=>[$encode('two','pdfs','old-id'),$encode('one','attachments','old-id')]],
]];
docsCheck(nic_backup_document_tombstones($fixture)===[base64_encode('one')=>$registry],'Same key in other account or kind was not isolated.');
$collision=$fixture;
$collision['tables']['nic_user_documents']['rows'][]=$encode('one','pdfs','old-id');
rejectDocumentInvalid(fn()=>nic_backup_document_tombstones($collision),'bereits gelöschtes Dokument');
$collision=$fixture;
$collision['tables']['nic_user_data']['rows'][]=$encode('one','settlement-state',json_encode($state([['id'=>'bad','history'=>[['pdfId'=>'old-id']]]]),JSON_THROW_ON_ERROR));
rejectDocumentInvalid(fn()=>nic_backup_document_tombstones($collision),'gelöschtes Original-PDF');
echo "PASS: document tombstone format, history protection and backup isolation\n";
