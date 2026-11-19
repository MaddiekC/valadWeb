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
}
