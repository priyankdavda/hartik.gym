<?php
// Copy this file to config.php and fill in your database details. Keep config.php private.
return [
    'db_host' => 'localhost',
    'db_port' => 3306,
    'db_name' => 'repbook',
    'db_user' => 'DB_USER',
    'db_pass' => 'DB_PASSWORD',
    'allow_register' => true,
    'max_registrations_per_hour' => 10,   // per IP address
];
