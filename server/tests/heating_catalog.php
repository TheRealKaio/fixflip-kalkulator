<?php
declare(strict_types=1);
require __DIR__.'/../webspace/immocheck-private/app.php';
$cases=json_decode(stream_get_contents(STDIN),true,64,JSON_THROW_ON_ERROR);
foreach($cases['valid'] as $catalog){
    if(!nic_heating_catalog_valid(json_encode($catalog,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE)))
        throw new RuntimeException('Valid catalog rejected.');
}
foreach($cases['invalid'] as $catalog){
    if(nic_heating_catalog_valid(json_encode($catalog,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE)))
        throw new RuntimeException('Invalid catalog accepted.');
}
if(nic_heating_catalog_valid('not json')||nic_heating_catalog_valid(null))
    throw new RuntimeException('Invalid input accepted.');
echo "PASS: server catalog validation\n";
