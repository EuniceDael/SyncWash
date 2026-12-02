<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'resend' => [
        'key' => env('RESEND_KEY'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'sms' => [
        'provider' => env('SMS_PROVIDER', 'philsms'),
    ],

    'philsms' => [
        'enabled' => filter_var(env('PHILSMS_ENABLED', true), FILTER_VALIDATE_BOOLEAN),
        'api_token' => env('PHILSMS_API_TOKEN'),
        'sender_id' => env('PHILSMS_SENDER_ID', 'PhilSMS'),
        'base_url' => env('PHILSMS_BASE_URL', 'https://dashboard.philsms.com/api/v3'),
        'timeout' => (int) env('PHILSMS_TIMEOUT', 15),
    ],

    'semaphore' => [
        'enabled' => filter_var(env('SEMAPHORE_ENABLED', true), FILTER_VALIDATE_BOOLEAN),
        'api_key' => env('SEMAPHORE_API_KEY'),
        'sender_name' => env('SEMAPHORE_SENDER_NAME'),
        'base_url' => env('SEMAPHORE_BASE_URL', 'https://api.semaphore.co/api/v4'),
        'timeout' => (int) env('SEMAPHORE_TIMEOUT', 15),
    ],

    'textbee' => [
        'enabled' => filter_var(env('TEXTBEE_ENABLED', true), FILTER_VALIDATE_BOOLEAN),
        'api_key' => env('TEXTBEE_API_KEY'),
        'device_id' => env('TEXTBEE_DEVICE_ID'),
        'sim_slot' => env('TEXTBEE_SIM_SLOT'),
        'base_url' => env('TEXTBEE_BASE_URL', 'https://api.textbee.dev/api/v1'),
        'timeout' => (int) env('TEXTBEE_TIMEOUT', 15),
    ],

    'traccar' => [
        'enabled' => filter_var(env('TRACCAR_ENABLED', true), FILTER_VALIDATE_BOOLEAN),
        'url' => env('TRACCAR_SMS_URL'),
        'api_key' => env('TRACCAR_API_KEY'),
        'sim_slot' => env('TRACCAR_SIM_SLOT'),
        'timeout' => (int) env('TRACCAR_TIMEOUT', 15),
    ],

];
