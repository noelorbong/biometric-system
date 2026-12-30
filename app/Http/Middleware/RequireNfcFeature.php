<?php

namespace App\Http\Middleware;

use App\Models\AppSetting;
use Closure;
use Illuminate\Http\Request;

class RequireNfcFeature
{
    public function handle(Request $request, Closure $next, string $feature)
    {
        abort_unless(AppSetting::nfcFeatures()[$feature] ?? false, 403);

        return $next($request);
    }
}
