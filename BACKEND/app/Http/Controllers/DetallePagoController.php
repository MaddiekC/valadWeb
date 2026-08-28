<?php

namespace App\Http\Controllers;

use App\Models\Empresa;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DetallePagoController extends Controller
{
    public function cuposProv(Request $request)
    {
        $empresaId = $request->query('empresa_id');
        $codigoProveedor = $request->query('codigo_proveedor') ?: $request->query('codigo');

        // Conexión dinámica
        $this->configurarConexionDinamica($empresaId ? (int)$empresaId : null);

        try {
            $query = DB::connection('dynamic')
                ->table('SGI_Cxp_Catalogo as cata')
                ->whereNotNull('cata.codigo')
                ->whereRaw("LTRIM(RTRIM(cata.codigo)) <> ''");

            if ($codigoProveedor) {
                $query->where('cata.codigo', '=', $codigoProveedor);
            }

            $cupos = $query->select([
                'cata.id_fila',
                'cata.codigo as codigo',
                'cata.nombre as nombre',
                'cata.Cupo as cupo',
                //'cata.valor as valor',
            ])
                ->get();

            return response()->json($cupos);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Error al consultar la base de datos: ' . $e->getMessage()
            ], 500);
        }
    }

    public function autPagos(Request $request)
    {
        $empresaId = $request->query('empresa_id');
        $fechaInicio = $request->query('fecha_inicio');
        $fechaFin = $request->query('fecha_fin');
        $codigoProveedor = $request->query('codigo');

        // Conexión dinámica
        $this->configurarConexionDinamica($empresaId ? (int)$empresaId : null);

        try {
            $query = DB::connection('dynamic')
                ->table('SGI_Cxp_Deuda as cpd')
                ->orderByDesc('cpd.Vencimiento')
                ->leftJoin('ERP_Cxp_AutorizaPagos as ap', function ($join) {
                    $join->on('ap.id_fila', '=', 'cpd.id_fila');
                });

            if ($fechaInicio) {
                $query->whereRaw("cpd.Vencimiento >= ?", [$fechaInicio . ' 00:00:00']);
            }
            if ($fechaFin) {
                $query->whereRaw("cpd.Vencimiento <= ?", [$fechaFin . ' 23:59:59']);
            }
            if ($codigoProveedor) {
                $query->where('cpd.codigo', '=', $codigoProveedor);
            }

            $facDeud = $query->select([
                'cpd.Id_fila as id_fila',
                'cpd.Documento as documento',
                //'cpd.numero',
                'cpd.Comentario as concepto',
                'cpd.Tipo as tipo',
                //'cpd.cuota',
                'cpd.Emision as emision',
                'cpd.Vencimiento as vencimiento',
                DB::raw("CASE WHEN cpd.Vencimiento IS NOT NULL AND cpd.Vencimiento < GETDATE() THEN DATEDIFF(day, cpd.Vencimiento, GETDATE()) ELSE 0 END as dias_vencidos"),
                'cpd.Neto as saldo',
                'cpd.Saldo as valor',
                'cpd.Estado as estado'
            ])
                ->get();
            return response()->json($facDeud);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Error al consultar la base de datos: ' . $e->getMessage()
            ], 500);
        };
    }

    public function listarCheques(Request $request)
    {
        $empresaId = $request->query('empresa_id');
        $fechaInicio = $request->query('fecha_inicio');
        $fechaFin = $request->query('fecha_fin');
        $banco = $request->query('banco');

        // Conexión dinámica
        $this->configurarConexionDinamica($empresaId ? (int)$empresaId : null);

        try {
            $query = DB::connection('dynamic')
                ->table('ERP_Cxp_Detalle_Pagos as dp')
                ->leftJoin('SGI_Con_Cab as cc', function ($join) {
                    $join->on('cc.id_cia', '=', 'dp.id_cia')
                        ->where('cc.tipo', '=', 'EG')
                        ->whereRaw("CAST(cc.cheque as VARCHAR(50)) = CAST(dp.NroCheque as VARCHAR(50))");
                })
                ->leftJoin('SGI_Cxp_Catalogo as prov', 'prov.codigo', '=', 'dp.CodigoPro')
                ->where('dp.Tipo_Entidad', 'CHQ')
                ->where('dp.CuentaContable', '101010201002')
                ->where('dp.NroCheque', '=', 0);

            if ($fechaInicio) {
                $query->whereRaw("COALESCE(cc.fecha, dp.FechaPago) >= ?", [$fechaInicio . ' 00:00:00']);
            }
            if ($fechaFin) {
                $query->whereRaw("COALESCE(cc.fecha, dp.FechaPago) <= ?", [$fechaFin . ' 23:59:59']);
            }
            if ($banco) {
                $query->where('dp.BancoTarjeta', '=', $banco);
            }

            $cheques = $query->select([
                'dp.id_fila',
                'cc.documento as num_comp',
                DB::raw("COALESCE(cc.fecha, dp.FechaPago) as fecha_pago"),
                DB::raw("COALESCE(cc.beneficiario, prov.nombre) as beneficiario"),
                'dp.BancoTarjeta as banco',
                DB::raw("COALESCE(cc.observaciones, '') as concepto"),
                'dp.Valor as valor',
                'dp.NroCuenta as nro_cuenta',
                'prov.ruc as ruc'
            ])
                ->get();

            return response()->json($cheques);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Error al consultar la base de datos: ' . $e->getMessage()
            ], 500);
        }
    }

    public function listarTransacciones(Request $request)
    {
        $empresaId = $request->query('empresa_id');
        $fechaInicio = $request->query('fecha_inicio');
        $fechaFin = $request->query('fecha_fin');
        $banco = $request->query('banco');

        // Conexión dinámica
        $this->configurarConexionDinamica($empresaId ? (int)$empresaId : null);

        try {
            $query = DB::connection('dynamic')
                ->table('ERP_Cxp_Detalle_Pagos as dp')
                ->leftJoin('SGI_Con_Cab as cc', function ($join) {
                    $join->on('cc.id_cia', '=', 'dp.id_cia')
                        ->where('cc.tipo', '=', 'EG')
                        ->whereRaw("CAST(cc.cheque as VARCHAR(50)) = CAST(dp.NroCheque as VARCHAR(50))");
                })
                ->leftJoin('SGI_Cxp_Catalogo as prov', 'prov.codigo', '=', 'dp.CodigoPro')
                ->where('dp.Tipo_Entidad', 'TRA')
                ->where('dp.CuentaContable', '101010201002');

            if ($fechaInicio) {
                $query->whereRaw("COALESCE(cc.fecha, dp.FechaPago) >= ?", [$fechaInicio . ' 00:00:00']);
            }
            if ($fechaFin) {
                $query->whereRaw("COALESCE(cc.fecha, dp.FechaPago) <= ?", [$fechaFin . ' 23:59:59']);
            }
            if ($banco) {
                $query->where('dp.BancoTarjeta', '=', $banco);
            }

            $transacciones = $query->select([
                'dp.id_fila',
                'cc.documento as num_comp',
                DB::raw("COALESCE(cc.fecha, dp.FechaPago) as fecha_pago"),
                DB::raw("COALESCE(cc.beneficiario, prov.nombre) as beneficiario"),
                'dp.BancoTarjeta as banco',
                DB::raw("COALESCE(cc.observaciones, '') as concepto"),
                'dp.Valor as valor',
                'dp.NroCuenta as nro_cuenta',
                'prov.ruc as ruc'
            ])
                ->get();

            return response()->json($transacciones);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Error al consultar la base de datos: ' . $e->getMessage()
            ], 500);
        }
    }
}
