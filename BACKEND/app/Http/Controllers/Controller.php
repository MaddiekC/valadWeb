<?php

namespace App\Http\Controllers;

use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Foundation\Validation\ValidatesRequests;
use Illuminate\Routing\Controller as BaseController;

class Controller extends BaseController
{
    use AuthorizesRequests, ValidatesRequests;

    protected function configurarConexionDinamica(?int $empresaId)
    {
        $databaseName = 'VALAD';

        if ($empresaId) {
            $empresa = \App\Models\Empresa::where('idEmpresa', $empresaId)->first();
            if ($empresa && $empresa->Base_sqlServer) {
                $databaseName = trim($empresa->Base_sqlServer);
            }
        }

        config([
            'database.connections.dynamic' => array_merge(
                config('database.connections.sqlsrv_db4'),
                ['database' => $databaseName]
            )
        ]);

        \Illuminate\Support\Facades\DB::purge('dynamic');
    }

    //BASE DE PRUEBA
    protected function configurarConexionDinamica2(?int $empresaId)
    {
        $databaseName = 'VALAD';

        if ($empresaId) {
            $empresa = \App\Models\Empresa::where('idEmpresa', $empresaId)->first();
            if ($empresa && $empresa->Base_sqlServer) {
                $databaseName = trim($empresa->Base_sqlServer);
            }
        }

        config([
            'database.connections.dynamic' => array_merge(
                config('database.connections.sqlsrv_db5'),
                ['database' => $databaseName]
            )
        ]);

        \Illuminate\Support\Facades\DB::purge('dynamic');
    }

    /**
     * Resuelve el nombre (o IP) del equipo cliente que realiza la petición.
     * Nunca devuelve null ni cadena vacía (respaldo final: 'DESCONOCIDO').
     */
    protected function obtenerEquipoCliente(\Illuminate\Http\Request $request): string
    {
        $ip = trim((string)($request->ip() ?? ''));

        if ($ip === '' || $ip === '127.0.0.1' || $ip === '::1') {
            $serverHost = trim((string)(gethostname() ?: ''));
            return $serverHost !== '' ? substr($serverHost, 0, 50) : 'DESCONOCIDO';
        }

        $host = @gethostbyaddr($ip);
        if (is_string($host)) {
            $host = trim($host);
            if ($host !== '' && $host !== $ip && !filter_var($host, FILTER_VALIDATE_IP)) {
                $shortHost = trim(explode('.', $host)[0]);
                if ($shortHost !== '') {
                    return substr($shortHost, 0, 50);
                }
            }
            if ($host !== '') {
                return substr($host, 0, 50);
            }
        }

        return $ip !== '' ? substr($ip, 0, 50) : 'DESCONOCIDO';
    }
}
