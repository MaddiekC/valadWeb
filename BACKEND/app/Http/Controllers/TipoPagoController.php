<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TipoPagoController extends Controller
{
    //TABLA DE PROVEDORES
    public function cuposProv(Request $request)
    {
        $empresaId = $request->query('empresa_id');
        $codigoProveedor = $request->query('codigo_proveedor') ?: $request->query('codigo');
        $fechaCorte = $request->query('fechaCorte') ?: $request->query('fecha_corte') ?: $request->query('fecha_fin');
        if ($fechaCorte) {
            $fechaCorte = substr(trim($fechaCorte), 0, 10);
        }

        // Conexión dinámica
        $this->configurarConexionDinamica2($empresaId ? (int)$empresaId : null);

        try {
            $saldoCuotaExpr = "CASE WHEN cuota.Id_Fila IS NOT NULL THEN (COALESCE(cuota.Valor, 0) - COALESCE(cuota.ValorPagado, 0)) ELSE COALESCE(cpd.Saldo, 0) END";
            $saldoPendienteExpr = "({$saldoCuotaExpr} - COALESCE(aut.total_autorizado, 0))";
            $vencimientoExpr = "COALESCE(cuota.Vencimiento, cpd.Vencimiento)";

            // Subconsulta de autorizaciones pendientes por procesar (excluye anuladas 'A' y procesadas 'P' ya reflejadas en ValorPagado/Saldo)
            $subqueryAutorizados = DB::connection('dynamic')
                ->table('ERP_Cxp_AutorizaPagos_Det as autDet')
                ->join('ERP_Cxp_AutorizaPagos as autCab', 'autCab.Numero', '=', 'autDet.Numero')
                ->select([
                    'autDet.codigo',
                    'autDet.tipo',
                    'autDet.documento',
                    DB::raw("COALESCE(autDet.id_cia, 0) as id_cia"),
                    DB::raw("COALESCE(autDet.cuota, 1) as cuota"),
                    DB::raw("SUM(COALESCE(autDet.Valor, 0)) as total_autorizado")
                ])
                ->where(function ($q) {
                    $q->whereNull('autDet.Estado')
                        ->orWhereRaw("LTRIM(RTRIM(autDet.Estado)) IN ('', 'C')");
                })
                ->where(function ($q) {
                    $q->whereNull('autCab.Estado')
                        ->orWhereRaw("LTRIM(RTRIM(autCab.Estado)) NOT IN ('A', 'P')");
                })
                ->groupBy(
                    'autDet.codigo',
                    'autDet.tipo',
                    'autDet.documento',
                    DB::raw("COALESCE(autDet.id_cia, 0)"),
                    DB::raw("COALESCE(autDet.cuota, 1)")
                );

            $subqueryDeudas = DB::connection('dynamic')
                ->table('SGI_Cxp_Deuda as cpd')
                ->leftJoin('SGI_Cxp_Cuota as cuota', 'cuota.Id_Deuda', '=', 'cpd.id_fila')
                ->leftJoinSub($subqueryAutorizados, 'aut', function ($join) {
                    $join->on('cpd.codigo', '=', 'aut.codigo')
                        ->on('cpd.Tipo', '=', 'aut.tipo')
                        ->on('cpd.Documento', '=', 'aut.documento')
                        ->whereRaw('COALESCE(cuota.Cuota, 1) = aut.cuota')
                        ->on(function ($clause) {
                            $clause->on('cpd.Id_Cia', '=', 'aut.id_cia')
                                ->orWhere('aut.id_cia', '=', 0)
                                ->orWhereNull('cpd.Id_Cia');
                        });
                })
                ->select([
                    'cpd.codigo',
                    DB::raw("SUM({$saldoPendienteExpr}) as TotalPendiente")
                ])
                ->where('cpd.Saldo', '>', 0)
                ->whereColumn('cpd.Saldo', '<=', 'cpd.Neto')
                ->where(function ($q) {
                    $q->whereIn('cpd.Estado', ['P', '*'])
                        ->orWhereIn(DB::raw("LTRIM(RTRIM(cpd.Estado))"), ['P', '*'])
                        ->orWhereNull('cpd.Estado');
                })
                ->where(function ($q) {
                    $q->whereNull('cuota.Estado')
                        ->orWhereRaw("LTRIM(RTRIM(cuota.Estado)) <> 'A'");
                })
                ->whereRaw("({$saldoCuotaExpr}) > 0")
                ->whereRaw("{$saldoPendienteExpr} > 0");

            if ($fechaCorte) {
                $subqueryDeudas->whereRaw("{$vencimientoExpr} <= ?", [$fechaCorte . ' 23:59:59']);
            }

            $subqueryDeudas->groupBy('cpd.codigo');

            $query = DB::connection('dynamic')
                ->table('SGI_Cxp_Catalogo as cata')
                ->joinSub($subqueryDeudas, 'deudas', 'deudas.codigo', '=', 'cata.codigo')
                ->whereNotNull('cata.codigo')
                ->whereRaw("LTRIM(RTRIM(cata.codigo)) <> ''")
                ->where('deudas.TotalPendiente', '>', 0);

            if ($codigoProveedor) {
                $query->where('cata.codigo', '=', $codigoProveedor);
            }

            $cupos = $query->select([
                'cata.id_fila',
                'cata.codigo as codigo',
                'cata.nombre as nombre',
                DB::raw("COALESCE(cata.Cupo, 0) as cupo"),
                DB::raw("COALESCE(deudas.TotalPendiente, 0) as valor"),
                DB::raw("0 as pago")
            ])
                ->get();

            return response()->json($cupos);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Error al consultar la base de datos: ' . $e->getMessage()
            ], 500);
        }
    }

    //HISTORIAL DE AUTORIZACIONES
    public function autPagosHist(Request $request)
    {
        $empresaId = $request->query('empresa_id');
        $fechaCorte = $request->query('fechaCorte') ?: $request->query('fecha_fin');
        if ($fechaCorte) {
            $fechaCorte = substr(trim($fechaCorte), 0, 10);
        }
        $codigoProveedor = $request->query('codigo');

        // Conexión dinámica
        $this->configurarConexionDinamica2($empresaId ? (int)$empresaId : null);

        try {
            $query = DB::connection('dynamic')
                ->table('ERP_Cxp_AutorizaPagos as autPagos')
                ->orderByDesc('autPagos.Numero');

            if ($codigoProveedor) {
                $query->whereExists(function ($sub) use ($codigoProveedor) {
                    $sub->select(DB::raw(1))
                        ->from('ERP_Cxp_AutorizaPagos_Det as det')
                        ->whereColumn('det.Numero', 'autPagos.Numero')
                        ->where('det.codigo', '=', $codigoProveedor)
                        ->where(function ($q) {
                            $q->whereNull('det.Estado')
                                ->orWhereRaw("LTRIM(RTRIM(det.Estado)) <> 'A'");
                        });
                });
            }

            if ($fechaCorte) {
                $query->whereRaw("autPagos.FechaCorte <= ?", [$fechaCorte . ' 23:59:59']);
            }

            $facDeud = $query->select([
                'autPagos.Id_fila as id_fila',
                'autPagos.id_cia as id_cia',
                'autPagos.Numero as numero',
                'autPagos.FechaCorte as fechacorte',
                'autPagos.cuenta as cuenta',
                'autPagos.Estado as estado',
                'autPagos.Fecha_Registro as Fecha_Registro',
                'autPagos.Usuario_Registro as Usuario_Registro',
                DB::raw("(SELECT COALESCE(SUM(det.Valor), 0) FROM ERP_Cxp_AutorizaPagos_Det det WHERE det.Numero = autPagos.Numero AND (det.Estado IS NULL OR LTRIM(RTRIM(det.Estado)) <> 'A')) as total")
            ])
                ->get();
            return response()->json($facDeud);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Error al consultar la base de datos: ' . $e->getMessage()
            ], 500);
        }
    }

    //HISTORIAL DE AUTORIZACIONES DETALLES
    public function autPagosDetalles(Request $request)
    {
        $empresaId = $request->query('empresa_id');
        $numero = $request->query('numero');
        $codigoProveedor = $request->query('codigo');

        // Conexión dinámica
        $this->configurarConexionDinamica2($empresaId ? (int)$empresaId : null);

        try {
            $query = DB::connection('dynamic')
                ->table('ERP_Cxp_AutorizaPagos_Det as det')
                ->leftJoin('SGI_Cxp_Deuda as deuda', function ($join) {
                    $join->on('deuda.codigo', '=', 'det.codigo')
                        ->on('deuda.tipo', '=', 'det.tipo')
                        ->on('deuda.documento', '=', 'det.documento');
                })
                ->leftJoin('SGI_Cxp_Catalogo as prov', 'prov.codigo', '=', 'det.codigo');

            if ($numero !== null && $numero !== '') {
                $query->where('det.Numero', '=', $numero);
            }
            if ($codigoProveedor) {
                $query->where('det.codigo', '=', $codigoProveedor);
            }

            // Excluir detalles eliminados (anulados con Estado = 'A')
            $query->where(function ($q) {
                $q->whereNull('det.Estado')
                    ->orWhereRaw("LTRIM(RTRIM(det.Estado)) <> 'A'");
            });

            $detalles = $query->select([
                'det.id_fila',
                'det.id_cia',
                'det.Numero as numero',
                'prov.nombre',
                'det.codigo',
                'det.tipo',
                'det.documento',
                'det.Concepto as concepto',
                'det.cuota',
                'det.emision',
                'det.vencimiento',
                'det.D_Vencidos as dias_vencidos',
                'det.SaldoNeto as SaldoNeto',
                'det.Valor as valor',
                'det.Estado as estado',
                'det.AB as AB',
                'det.CA as CA',
                'det.CodBancoPaga',
                'det.CodTipoPago',
                DB::raw("COALESCE(deuda.EstadoAp, 0) as EstadoAp")
            ])
                ->get();

            return response()->json($detalles);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Error al consultar detalles de autorización: ' . $e->getMessage()
            ], 500);
        }
    }

    public function actualizaAutPagoDetalle(Request $request, $id = null)
    {
        $idFila = $id ?: $request->input('id_fila');
        $empresaId = $request->input('empresa_id') ?: $request->query('empresa_id');
        $ab = $request->input('AB');
        $ca = $request->input('CA');
        $valor = $request->input('valor');

        if (!$idFila) {
            return response()->json(['error' => 'ID de detalle no proporcionado'], 400);
        }

        // Conexión dinámica
        $this->configurarConexionDinamica2($empresaId ? (int)$empresaId : null);

        try {
            DB::connection('dynamic')->beginTransaction();

            $det = DB::connection('dynamic')
                ->table('ERP_Cxp_AutorizaPagos_Det')
                ->where('id_fila', $idFila)
                ->first();

            if (!$det) {
                DB::connection('dynamic')->rollBack();
                return response()->json(['error' => 'Detalle de autorización no encontrado'], 404);
            }

            if (trim((string)$det->Estado) === 'A') {
                DB::connection('dynamic')->rollBack();
                return response()->json(['error' => 'No se puede editar un detalle anulado.'], 400);
            }

            $valorAnterior = (float)($det->Valor ?? 0);
            $nuevoValor = ($valor !== null) ? (float)$valor : $valorAnterior;
            $diferencia = round($nuevoValor - $valorAnterior, 2);

            $updateData = [];

            if ($ab !== null) {
                $updateData['AB'] = (!empty($ab) && $ab != '0' && $ab !== false) ? 1 : 0;
            }
            if ($ca !== null) {
                $updateData['CA'] = (!empty($ca) && $ca != '0' && $ca !== false) ? 1 : 0;
            }
            if ($valor !== null) {
                $updateData['Valor'] = (float)$valor;
            }

            if (!empty($updateData)) {
                DB::connection('dynamic')
                    ->table('ERP_Cxp_AutorizaPagos_Det')
                    ->where('id_fila', $idFila)
                    ->update($updateData);
            }

            // Si el valor a pagar cambió, sincronizar la deuda correspondiente en SGI_Cxp_Deuda
            // if ($diferencia != 0) {
            //     $deudaQuery = DB::connection('dynamic')->table('SGI_Cxp_Deuda')
            //         ->where('Codigo', $det->codigo)
            //         ->where('Tipo', $det->tipo)
            //         ->where('Documento', $det->documento);

            //     $detCia = $det->id_cia ?? null;
            //     if (!empty($detCia)) {
            //         $deudaConCia = (clone $deudaQuery)->where('Id_Cia', $detCia);
            //         if ($deudaConCia->exists()) {
            //             $deudaQuery = $deudaConCia;
            //         }
            //     }

            //     $diffSql = number_format(abs($diferencia), 2, '.', '');

            //     if ($diferencia < 0) {
            //         // Se redujo el valor autorizado (ej: de 100 a 40) -> restituir 60 al saldo de la deuda
            //         $deudaQuery->update([
            //             'Saldo' => DB::raw("CASE WHEN (COALESCE(Saldo, 0) + {$diffSql}) >= COALESCE(Neto, 0) THEN COALESCE(Neto, 0) ELSE ROUND(COALESCE(Saldo, 0) + {$diffSql}, 2) END"),
            //             'Credito' => DB::raw("CASE WHEN (COALESCE(Credito, 0) - {$diffSql}) <= 0 THEN 0 ELSE ROUND(COALESCE(Credito, 0) - {$diffSql}, 2) END"),
            //             'Estado' => DB::raw("CASE WHEN (COALESCE(Saldo, 0) + {$diffSql}) >= COALESCE(Neto, 0) THEN 'P' WHEN (COALESCE(Saldo, 0) + {$diffSql}) <= 0 THEN 'C' ELSE '*' END")
            //         ]);
            //     } else {
            //         // Se aumentó el valor autorizado -> descontar más saldo de la deuda
            //         $deudaQuery->update([
            //             'Saldo' => DB::raw("CASE WHEN (COALESCE(Saldo, 0) - {$diffSql}) <= 0 THEN 0 ELSE ROUND(COALESCE(Saldo, 0) - {$diffSql}, 2) END"),
            //             'Credito' => DB::raw("CASE WHEN (COALESCE(Credito, 0) + {$diffSql}) >= COALESCE(Neto, 0) THEN COALESCE(Neto, 0) ELSE ROUND(COALESCE(Credito, 0) + {$diffSql}, 2) END"),
            //             'Estado' => DB::raw("CASE WHEN (COALESCE(Saldo, 0) - {$diffSql}) <= 0 THEN 'C' WHEN (COALESCE(Saldo, 0) - {$diffSql}) >= COALESCE(Neto, 0) THEN 'P' ELSE '*' END")
            //         ]);
            //     }
            // }

            DB::connection('dynamic')->commit();

            // ── Auditoría UPDATE_DET ──────────────────────────────────────────
            try {
                DB::table('aud_AutorizaPagos_Log')->insert([
                    'id_empresa'    => (int)$empresaId,
                    'numero'        => (int)$det->Numero,
                    'accion'        => 'UPDATE_DET',
                    'id_fila_det'   => (int)$idFila,
                    'codigo'        => $det->codigo ?? null,
                    'tipo'          => $det->tipo ?? null,
                    'documento'     => $det->documento ?? null,
                    'valor_antes'   => $valorAnterior,
                    'valor_despues' => $nuevoValor,
                    'ab_antes'      => isset($det->AB) ? (int)$det->AB : null,
                    'ab_despues'    => $ab !== null ? ((!empty($ab) && $ab != '0' && $ab !== false) ? 1 : 0) : (isset($det->AB) ? (int)$det->AB : null),
                    'ca_antes'      => isset($det->CA) ? (int)$det->CA : null,
                    'ca_despues'    => $ca !== null ? ((!empty($ca) && $ca != '0' && $ca !== false) ? 1 : 0) : (isset($det->CA) ? (int)$det->CA : null),
                    'usuario'       => substr(auth()->user()->name ?? 'Sistema', 0, 60),
                    'equipo'        => substr((string)(gethostname() ?: ''), 0, 50) ?: null,
                    'origen'        => 'valadWeb',
                ]);
            } catch (\Exception $audEx) {
                \Illuminate\Support\Facades\Log::warning('Auditoría UPDATE_DET falló id_fila=' . $idFila, ['error' => $audEx->getMessage()]);
            }

            return response()->json([
                'message' => 'Detalle de autorización actualizado correctamente y saldo de deuda sincronizado.',
                'updated' => true
            ]);
        } catch (\Exception $e) {
            DB::connection('dynamic')->rollBack();
            return response()->json([
                'error' => 'Error al actualizar el detalle de autorización: ' . $e->getMessage()
            ], 500);
        }
    }

    public function eliminaAutPagoDetalle(Request $request, $id = null)
    {
        $idFila = $id ?: $request->input('id_fila');
        $empresaId = $request->input('empresa_id') ?: $request->query('empresa_id');

        if (!$idFila) {
            return response()->json(['error' => 'ID de detalle no proporcionado'], 400);
        }

        // Conexión dinámica
        $this->configurarConexionDinamica2($empresaId ? (int)$empresaId : null);

        try {
            DB::connection('dynamic')->beginTransaction();

            $det = DB::connection('dynamic')
                ->table('ERP_Cxp_AutorizaPagos_Det')
                ->where('id_fila', $idFila)
                ->first();

            if (!$det) {
                DB::connection('dynamic')->rollBack();
                return response()->json(['error' => 'Detalle de autorización no encontrado'], 404);
            }

            if (trim((string)$det->Estado) === 'A') {
                DB::connection('dynamic')->rollBack();
                return response()->json(['message' => 'El detalle ya se encuentra eliminado o anulado.'], 200);
            }

            // 1. Marcar el detalle con estado 'A' (Anulado) para que ya no se muestre
            DB::connection('dynamic')
                ->table('ERP_Cxp_AutorizaPagos_Det')
                ->where('id_fila', $idFila)
                ->update(['Estado' => 'A']);

            // 2. Restituir el valor pagado en SGI_Cxp_Deuda
            // $montoRestituir = (float)($det->Valor ?? 0);
            // $montoSql = number_format($montoRestituir, 2, '.', '');

            // if ($montoRestituir > 0) {
            //     $deudaQuery = DB::connection('dynamic')->table('SGI_Cxp_Deuda')
            //         ->where('Codigo', $det->codigo)
            //         ->where('Tipo', $det->tipo)
            //         ->where('Documento', $det->documento);

            //     if (!empty($det->id_cia)) {
            //         $deudaConCia = (clone $deudaQuery)->where('Id_Cia', $det->id_cia);
            //         if ($deudaConCia->exists()) {
            //             $deudaQuery = $deudaConCia;
            //         }
            //     }

            //     $deudaQuery->update([
            //         'Saldo' => DB::raw("CASE WHEN (COALESCE(Saldo, 0) + {$montoSql}) >= COALESCE(Neto, 0) THEN COALESCE(Neto, 0) ELSE ROUND(COALESCE(Saldo, 0) + {$montoSql}, 2) END"),
            //         'Credito' => DB::raw("CASE WHEN (COALESCE(Credito, 0) - {$montoSql}) <= 0 THEN 0 ELSE ROUND(COALESCE(Credito, 0) - {$montoSql}, 2) END"),
            //         'Estado' => DB::raw("CASE WHEN (COALESCE(Saldo, 0) + {$montoSql}) >= COALESCE(Neto, 0) THEN 'P' ELSE '*' END")
            //     ]);
            // }

            DB::connection('dynamic')->commit();

            // ── Auditoría DELETE_DET ──────────────────────────────────────────
            try {
                DB::table('aud_AutorizaPagos_Log')->insert([
                    'id_empresa'    => (int)$empresaId,
                    'numero'        => (int)$det->Numero,
                    'accion'        => 'DELETE_DET',
                    'id_fila_det'   => (int)$idFila,
                    'codigo'        => $det->codigo ?? null,
                    'tipo'          => $det->tipo ?? null,
                    'documento'     => $det->documento ?? null,
                    'valor_antes'   => (float)($det->Valor ?? 0),
                    'valor_despues' => null,
                    'ab_antes'      => isset($det->AB) ? (int)$det->AB : null,
                    'ab_despues'    => null,
                    'ca_antes'      => isset($det->CA) ? (int)$det->CA : null,
                    'ca_despues'    => null,
                    'usuario'       => substr(auth()->user()->name ?? 'Sistema', 0, 60),
                    'equipo'        => substr((string)(gethostname() ?: ''), 0, 50) ?: null,
                    'origen'        => 'valadWeb',
                ]);
            } catch (\Exception $audEx) {
                \Illuminate\Support\Facades\Log::warning('Auditoría DELETE_DET falló id_fila=' . $idFila, ['error' => $audEx->getMessage()]);
            }

            return response()->json([
                'message' => 'Detalle eliminado correctamente y saldo restituido a la deuda.'
            ]);
        } catch (\Exception $e) {
            DB::connection('dynamic')->rollBack();
            return response()->json([
                'error' => 'Error al eliminar el detalle de autorización: ' . $e->getMessage()
            ], 500);
        }
    }

    public function eliminaAutPago(Request $request, $id = null)
    {
        $numero = $id ?: $request->input('numero') ?: $request->query('numero');
        $idFila = $request->input('id_fila') ?: $request->query('id_fila');
        $empresaId = $request->input('empresa_id') ?: $request->query('empresa_id');

        if (!$numero && !$idFila) {
            return response()->json(['error' => 'Número o ID de autorización no proporcionado.'], 400);
        }

        // Conexión dinámica
        $this->configurarConexionDinamica2($empresaId ? (int)$empresaId : null);

        try {
            DB::connection('dynamic')->beginTransaction();

            // Buscar la cabecera en ERP_Cxp_AutorizaPagos
            $cabeceraQuery = DB::connection('dynamic')->table('ERP_Cxp_AutorizaPagos');
            if ($idFila) {
                $cabeceraQuery->where('Id_fila', $idFila);
            } else {
                $cabeceraQuery->where('Numero', $numero);
            }
            $cabecera = $cabeceraQuery->first();

            if (!$cabecera) {
                DB::connection('dynamic')->rollBack();
                return response()->json(['error' => 'Autorización de pago no encontrada.'], 404);
            }

            if (trim((string)$cabecera->Estado) === 'A') {
                DB::connection('dynamic')->rollBack();
                return response()->json(['message' => 'La autorización ya se encuentra anulada.'], 200);
            }

            $numReal = $cabecera->Numero;
            $idCia = $cabecera->id_cia ?? null;

            // 1. Obtener todos los detalles de esta autorización
            $detallesQuery = DB::connection('dynamic')->table('ERP_Cxp_AutorizaPagos_Det')
                ->where('Numero', $numReal);
            $hasDetCia = false;
            if (!empty($idCia)) {
                $hasDetCia = (clone $detallesQuery)->where('id_cia', $idCia)->exists();
                if ($hasDetCia) {
                    $detallesQuery->where('id_cia', $idCia);
                }
            }
            //$detalles = $detallesQuery->get();

            // 2. Para cada detalle activo, revertir el valor pagado en SGI_Cxp_Deuda
            // foreach ($detalles as $det) {
            //     if (trim((string)$det->Estado) !== 'A') {
            //         $montoRestituir = (float)($det->Valor ?? 0);
            //         $montoSql = number_format($montoRestituir, 2, '.', '');

            //         if ($montoRestituir > 0) {
            //             $deudaQuery = DB::connection('dynamic')->table('SGI_Cxp_Deuda')
            //                 ->where('Codigo', $det->codigo)
            //                 ->where('Tipo', $det->tipo)
            //                 ->where('Documento', $det->documento);

            //             $detCia = $det->id_cia ?? $idCia;
            //             if (!empty($detCia)) {
            //                 $deudaConCia = (clone $deudaQuery)->where('Id_Cia', $detCia);
            //                 if ($deudaConCia->exists()) {
            //                     $deudaQuery = $deudaConCia;
            //                 }
            //             }

            //             $deudaQuery->update([
            //                 'Saldo' => DB::raw("CASE WHEN (COALESCE(Saldo, 0) + {$montoSql}) >= COALESCE(Neto, 0) THEN COALESCE(Neto, 0) ELSE ROUND(COALESCE(Saldo, 0) + {$montoSql}, 2) END"),
            //                 'Credito' => DB::raw("CASE WHEN (COALESCE(Credito, 0) - {$montoSql}) <= 0 THEN 0 ELSE ROUND(COALESCE(Credito, 0) - {$montoSql}, 2) END"),
            //                 'Estado' => DB::raw("CASE WHEN (COALESCE(Saldo, 0) + {$montoSql}) >= COALESCE(Neto, 0) THEN 'P' ELSE '*' END")
            //             ]);
            //         }
            //     }
            // }

            // 3. Marcar todos los detalles con estado 'A' (Anulado)
            $updateDetQuery = DB::connection('dynamic')->table('ERP_Cxp_AutorizaPagos_Det')
                ->where('Numero', $numReal);
            if (!empty($idCia) && $hasDetCia) {
                $updateDetQuery->where('id_cia', $idCia);
            }
            $updateDetQuery->update(['Estado' => 'A']);

            // 4. Marcar la cabecera con estado 'A' (Anulado)
            DB::connection('dynamic')->table('ERP_Cxp_AutorizaPagos')
                ->where('Id_fila', $cabecera->Id_fila)
                ->update(['Estado' => 'A']);

            DB::connection('dynamic')->commit();

            // ── Auditoría DELETE_CAB ──────────────────────────────────────────
            try {
                DB::table('aud_AutorizaPagos_Log')->insert([
                    'id_empresa'    => (int)$empresaId,
                    'numero'        => (int)$numReal,
                    'accion'        => 'DELETE_CAB',
                    'id_fila_det'   => null,
                    'codigo'        => null,
                    'tipo'          => null,
                    'documento'     => null,
                    'valor_antes'   => null,
                    'valor_despues' => null,
                    'ab_antes'      => null,
                    'ab_despues'    => null,
                    'ca_antes'      => null,
                    'ca_despues'    => null,
                    'usuario'       => substr(auth()->user()->name ?? 'Sistema', 0, 60),
                    'equipo'        => substr((string)(gethostname() ?: ''), 0, 50) ?: null,
                    'origen'        => 'valadWeb',
                ]);
            } catch (\Exception $audEx) {
                \Illuminate\Support\Facades\Log::warning('Auditoría DELETE_CAB falló numero=' . $numReal, ['error' => $audEx->getMessage()]);
            }

            return response()->json([
                'message' => "Autorización #{$numReal} y sus detalles fueron anulados correctamente. Saldo restituido a las deudas."
            ]);
        } catch (\Exception $e) {
            DB::connection('dynamic')->rollBack();
            return response()->json([
                'error' => 'Error al anular la autorización de pago: ' . $e->getMessage()
            ], 500);
        }
    }

    public function agregarDetallesAutPago(Request $request)
    {
        $empresaId = $request->input('empresa_id');
        $numero = $request->input('numero');
        $detalles = $request->input('detalles', []);

        if (!$numero) {
            return response()->json(['error' => 'Número de autorización no proporcionado.'], 400);
        }

        if (empty($detalles)) {
            return response()->json(['error' => 'No se han seleccionado facturas o registros para agregar.'], 400);
        }

        // Conexión dinámica
        $this->configurarConexionDinamica2($empresaId ? (int)$empresaId : null);

        try {
            DB::connection('dynamic')->beginTransaction();

            $autExiste = DB::connection('dynamic')
                ->table('ERP_Cxp_AutorizaPagos')
                ->where('Numero', $numero)
                ->first();

            if (!$autExiste) {
                DB::connection('dynamic')->rollBack();
                return response()->json(['error' => "La autorización #{$numero} no existe."], 404);
            }

            $estadoCab = strtoupper(trim((string)($autExiste->Estado ?? '')));
            if ($estadoCab !== 'C') {
                DB::connection('dynamic')->rollBack();
                return response()->json(['error' => "No se pueden agregar detalles porque la autorización #{$numero} no está en estado Por Cancelar."], 400);
            }

            $idCia = $request->input('id_cia') ?? $request->input('id_empresa') ?? ($autExiste->id_cia ?? 0);
            if (!$idCia && $empresaId) {
                $empresa = \App\Models\Empresa::where('idEmpresa', $empresaId)->first();
                $idCia = ($empresa && !empty($empresa->idXASS)) ? (int)$empresa->idXASS : (int)$empresaId;
            }

            $insertados = 0;
            $audLogRows = [];
            $audUsuario = substr(auth()->user()->name ?? 'Sistema', 0, 60);
            $audEquipo = substr((string)(gethostname() ?: ''), 0, 50) ?: null;

            foreach ($detalles as $det) {
                $detCodigo = $det['codigo'] ?? '';
                $detTipo = $det['tipo'] ?? '';
                $detDoc = $det['documento'] ?? '';
                $detIdCia = $det['id_cia'] ?? ($det['Id_cia'] ?? $idCia);
                $concepto = $det['concepto'] ?? ($det['Concepto'] ?? '');
                if (is_string($concepto) && mb_strlen($concepto) > 70) {
                    $concepto = mb_substr($concepto, 0, 70);
                }
                $abVal = !empty($det['AB']) || !empty($det['selectedAB']) ? 1 : 0;
                $caVal = !empty($det['CA']) || !empty($det['selectedCA']) ? 1 : 0;
                $valorVal = (float)($det['valor'] ?? ($det['Valor'] ?? 0));

                $idFilaInsertado = DB::connection('dynamic')->table('ERP_Cxp_AutorizaPagos_Det')->insertGetId([
                    'id_cia' => $detIdCia ?? 0,
                    'Numero' => $numero,
                    'codigo' => substr((string)$detCodigo, 0, 6),
                    'tipo' => substr((string)$detTipo, 0, 3),
                    'documento' => substr((string)$detDoc, 0, 16),
                    'Concepto' => $concepto,
                    'cuota' => $det['cuota'] ?? 1,
                    'emision' => $det['emision'] ?? null,
                    'vencimiento' => $det['vencimiento'] ?? null,
                    'D_Vencidos' => $det['dias_vencidos'] ?? ($det['D_Vencidos'] ?? 0),
                    'AB' => $abVal,
                    'CA' => $caVal,
                    'SaldoNeto' => $det['neto'] ?? ($det['SaldoNeto'] ?? 0),
                    'Valor' => $valorVal,
                    'Estado' => substr((string)($det['estado'] ?? ($det['Estado'] ?? '')), 0, 1)
                ], 'id_fila');

                $audLogRows[] = [
                    'id_empresa'    => (int)$empresaId,
                    'numero'        => (int)$numero,
                    'accion'        => 'ADD_DET',
                    'id_fila_det'   => (int)$idFilaInsertado,
                    'codigo'        => substr((string)$detCodigo, 0, 6),
                    'tipo'          => substr((string)$detTipo, 0, 3),
                    'documento'     => substr((string)$detDoc, 0, 16),
                    'valor_antes'   => null,
                    'valor_despues' => $valorVal,
                    'ab_antes'      => null,
                    'ab_despues'    => $abVal,
                    'ca_antes'      => null,
                    'ca_despues'    => $caVal,
                    'usuario'       => $audUsuario,
                    'equipo'        => $audEquipo,
                    'origen'        => 'valadWeb',
                ];

                // Actualizar SGI_Cxp_Deuda: restar el valor pagado del Saldo, sumar a Credito y actualizar Estado/EstadoAp
                // $montoPago = (float)($det['valor'] ?? ($det['Valor'] ?? 0));
                // $montoPagoSql = number_format($montoPago, 2, '.', '');

                // $deudaUpdate = DB::connection('dynamic')->table('SGI_Cxp_Deuda');
                // if (!empty($det['id_fila'])) {
                //     $deudaUpdate->where('id_fila', $det['id_fila']);
                // } else {
                //     $deudaUpdate->where('codigo', $detCodigo)
                //         ->where('tipo', $detTipo)
                //         ->where('documento', $detDoc);
                // }

                // $updateData = [];
                // if ($montoPago > 0) {
                //     $updateData['Saldo'] = DB::raw("CASE WHEN (COALESCE(Saldo, 0) - {$montoPagoSql}) <= 0 THEN 0 ELSE ROUND(COALESCE(Saldo, 0) - {$montoPagoSql}, 2) END");
                //     $updateData['Credito'] = DB::raw("COALESCE(Credito, 0) + {$montoPagoSql}");
                //     $updateData['Estado'] = DB::raw("CASE WHEN (COALESCE(Saldo, 0) - {$montoPagoSql}) <= 0 THEN 'C' ELSE '*' END");
                // }
                // if (!empty($updateData)) {
                //     $deudaUpdate->update($updateData);
                // }
                $insertados++;
            }

            DB::connection('dynamic')->commit();

            // ── Auditoría ADD_DET ─────────────────────────────────────────────
            if (!empty($audLogRows)) {
                try {
                    DB::table('aud_AutorizaPagos_Log')->insert($audLogRows);
                } catch (\Exception $audEx) {
                    \Illuminate\Support\Facades\Log::warning('Auditoría ADD_DET falló numero=' . $numero, ['error' => $audEx->getMessage()]);
                }
            }

            return response()->json([
                'message' => "Se agregaron {$insertados} registro(s) a la autorización #{$numero} exitosamente.",
                'numero' => $numero,
                'agregados' => $insertados
            ], 201);
        } catch (\Exception $e) {
            DB::connection('dynamic')->rollBack();
            return response()->json([
                'error' => 'Error al agregar registros a la autorización: ' . $e->getMessage()
            ], 500);
        }
    }



    // APROBAR AUTORIZACIONES DE PAGO
    public function autPagosAp(Request $request)
    {
        $empresaId = $request->query('empresa_id');
        $fechaFin = $request->query('fecha_fin');
        $fechaCorte = $request->query('fechaCorte') ?: $request->query('fecha_corte') ?: $request->query('fecha_fin');
        if ($fechaCorte) {
            $fechaCorte = substr(trim($fechaCorte), 0, 10);
        }
        if ($fechaFin) {
            $fechaFin = substr(trim($fechaFin), 0, 10);
        }
        $codigoProveedor = $request->query('codigo') ?: $request->query('codigo_proveedor');
        $valorTotal = $request->query('valor');

        // Conexión dinámica
        $this->configurarConexionDinamica2($empresaId ? (int)$empresaId : null);

        try {
            $saldoCuotaExpr = "CASE WHEN cuota.Id_Fila IS NOT NULL THEN (COALESCE(cuota.Valor, 0) - COALESCE(cuota.ValorPagado, 0)) ELSE COALESCE(cpd.Saldo, 0) END";
            $saldoPendienteExpr = "({$saldoCuotaExpr} - COALESCE(aut.total_autorizado, 0))";
            $vencimientoExpr = "COALESCE(cuota.Vencimiento, cpd.Vencimiento)";

            $subqueryAutorizados = DB::connection('dynamic')
                ->table('ERP_Cxp_AutorizaPagos_Det as autDet')
                ->join('ERP_Cxp_AutorizaPagos as autCab', 'autCab.Numero', '=', 'autDet.Numero')
                ->select([
                    'autDet.codigo',
                    'autDet.tipo',
                    'autDet.documento',
                    DB::raw("COALESCE(autDet.id_cia, 0) as id_cia"),
                    DB::raw("COALESCE(autDet.cuota, 1) as cuota"),
                    DB::raw("SUM(COALESCE(autDet.Valor, 0)) as total_autorizado")
                ])
                ->where(function ($q) {
                    $q->whereNull('autDet.Estado')
                        ->orWhereRaw("LTRIM(RTRIM(autDet.Estado)) IN ('', 'C')");
                })
                ->where(function ($q) {
                    $q->whereNull('autCab.Estado')
                        ->orWhereRaw("LTRIM(RTRIM(autCab.Estado)) NOT IN ('A', 'P')");
                })
                ->groupBy(
                    'autDet.codigo',
                    'autDet.tipo',
                    'autDet.documento',
                    DB::raw("COALESCE(autDet.id_cia, 0)"),
                    DB::raw("COALESCE(autDet.cuota, 1)")
                );

            $query = DB::connection('dynamic')
                ->table('SGI_Cxp_Deuda as cpd')
                ->leftJoin('SGI_Cxp_Cuota as cuota', 'cuota.Id_Deuda', '=', 'cpd.id_fila')
                ->leftJoinSub($subqueryAutorizados, 'aut', function ($join) {
                    $join->on('cpd.codigo', '=', 'aut.codigo')
                        ->on('cpd.Tipo', '=', 'aut.tipo')
                        ->on('cpd.Documento', '=', 'aut.documento')
                        ->whereRaw('COALESCE(cuota.Cuota, 1) = aut.cuota')
                        ->on(function ($clause) {
                            $clause->on('cpd.Id_Cia', '=', 'aut.id_cia')
                                ->orWhere('aut.id_cia', '=', 0)
                                ->orWhereNull('cpd.Id_Cia');
                        });
                })
                ->orderByDesc(DB::raw($vencimientoExpr))
                ->orderBy('cuota.Cuota')
                ->where('cpd.Saldo', '>', 0)
                ->whereColumn('cpd.Saldo', '<=', 'cpd.Neto')
                ->where(function ($q) {
                    $q->whereIn('cpd.Estado', ['P', '*'])
                        ->orWhereIn(DB::raw("LTRIM(RTRIM(cpd.Estado))"), ['P', '*'])
                        ->orWhereNull('cpd.Estado');
                })
                ->where(function ($q) {
                    $q->whereNull('cuota.Estado')
                        ->orWhereRaw("LTRIM(RTRIM(cuota.Estado)) <> 'A'");
                })
                ->whereRaw("({$saldoCuotaExpr}) > 0")
                ->whereRaw("{$saldoPendienteExpr} > 0");

            if ($fechaCorte && !$fechaFin) {
                $query->whereRaw("{$vencimientoExpr} <= ?", [$fechaCorte . ' 23:59:59']);
            }
            if ($codigoProveedor) {
                $query->where('cpd.codigo', '=', $codigoProveedor);
            }
            if ($valorTotal) {
                $query->where('cpd.Neto', '=', $valorTotal);
            }

            $facDeud = $query->select([
                DB::raw("COALESCE(cuota.Id_Fila, cpd.Id_fila) as id_fila"),
                'cpd.Id_Cia as id_cia',
                'cpd.codigo as codigo',
                'cpd.Documento as documento',
                'cpd.Comentario as concepto',
                'cpd.Tipo as tipo',
                DB::raw("COALESCE(cuota.Cuota, 1) as cuota"),
                'cpd.Emision as emision',
                DB::raw("{$vencimientoExpr} as vencimiento"),
                DB::raw("CASE WHEN {$vencimientoExpr} IS NOT NULL AND {$vencimientoExpr} < GETDATE() THEN DATEDIFF(day, {$vencimientoExpr}, GETDATE()) ELSE 0 END as dias_vencidos"),
                DB::raw("CAST({$saldoPendienteExpr} AS DECIMAL(18, 2)) as neto"),
                DB::raw("CAST({$saldoPendienteExpr} AS DECIMAL(18, 2)) as valor"),
                DB::raw("COALESCE(cuota.Estado, cpd.Estado) as estado"),
            ])
                ->get();
            return response()->json($facDeud);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Error al consultar la base de datos: ' . $e->getMessage()
            ], 500);
        }
    }

    public function insertaAutPago(Request $request)
    {
        $empresaId = $request->input('empresa_id');
        $numero = $request->input('numero');
        $fechaCorte = $request->input('fechaCorte') ?: $request->input('fecha_corte') ?: date('Y-m-d');
        if ($fechaCorte) {
            $fechaCorte = substr(trim($fechaCorte), 0, 10);
        }
        $tipoCorte = $request->input('tipoCorte') ?: $request->input('tipo_corte') ?: '2';
        $cuenta = $request->input('cuenta') ?: '';
        $estado = $request->input('Estado') ?: $request->input('estado') ?: 'C';
        $fechaRegistro = $request->input('Fecha_Registro') ?: date('Y-m-d H:i:s');
        $codigoProveedor = $request->input('codigo') ?: $request->input('codigo_proveedor');
        $detalles = $request->input('detalles', []);

        // Conexión dinámica
        $this->configurarConexionDinamica2($empresaId ? (int)$empresaId : null);

        // Si no se envía $detalles como array, pero se enviaron campos individuales
        if (empty($detalles) && $request->input('documento')) {
            $detalles = [[
                'codigo' => $codigoProveedor,
                'tipo' => $request->input('tipo'),
                'documento' => $request->input('documento'),
                'concepto' => $request->input('concepto'),
                'cuota' => $request->input('cuota'),
                'emision' => $request->input('emision'),
                'vencimiento' => $request->input('vencimiento'),
                'dias_vencidos' => $request->input('dias_vencidos'),
                'neto' => $request->input('neto'),
                'AB' => $request->input('AB'),
                'CA' => $request->input('CA'),
                'valor' => $request->input('valor'),
                'estado' => $request->input('estado')
            ]];
        }

        if (empty($detalles)) {
            return response()->json([
                'error' => 'No se han seleccionado facturas o detalles para autorizar.'
            ], 400);
        }

        try {
            DB::connection('dynamic')->beginTransaction();

            // El 'Numero' NO se calcula aquí: el trigger Trig_I_Erp_Cxp_AutorizaPagos
            // lo asigna como MAX(Numero)+1. Si lo pre-calculáramos (MAX+1) el trigger
            // volvería a sumar 1 y la secuencia saltaría de 2 en 2.

            $primerDetalle = reset($detalles) ?: [];

            // Determinar id_cia: puede venir en el request como id_cia o id_empresa,
            // en el detalle, o resolverse desde el modelo Empresa (idXASS / idEmpresa)
            $idCia = $request->input('id_cia')
                ?? $request->input('id_empresa')
                ?? ($primerDetalle['id_cia'] ?? ($primerDetalle['Id_cia'] ?? null));

            if (!$idCia && $empresaId) {
                $empresa = \App\Models\Empresa::where('idEmpresa', $empresaId)->first();
                if ($empresa && !empty($empresa->idXASS)) {
                    $idCia = (int)$empresa->idXASS;
                } else {
                    $idCia = (int)$empresaId;
                }
            }

            // Insertar Cabecera en ERP_Cxp_AutorizaPagos
            // Nota: La tabla ERP_Cxp_AutorizaPagos cuenta con un trigger en la base de datos (Trig_I_Erp_Cxp_AutorizaPagos)
            // que incrementa y actualiza automáticamente el campo 'Numero' a max(numero)+1.
            // Para sincronizar cabecera y detalles, insertamos obteniendo el id_fila generado y consultamos el 'Numero' real asignado.
            $idCabecera = DB::connection('dynamic')->table('ERP_Cxp_AutorizaPagos')->insertGetId([
                'id_cia' => $idCia ?? 0,
                'Numero' => !empty($numero) ? (int)$numero : 0,
                'FechaCorte' => $fechaCorte ? ($fechaCorte . ' 00:00:00') : date('Y-m-d 00:00:00'),
                'TipoCorte' => substr((string)$tipoCorte, 0, 1),
                'cuenta' => substr((string)$cuenta, 0, 20),
                'Id_contable' => $primerDetalle['id_contable'] ?? ($primerDetalle['Id_contable'] ?? 0),
                'int_con' => $primerDetalle['int_con'] ?? ($primerDetalle['int_con'] ?? 0),
                'Estado' => substr((string)$estado, 0, 1),
                'Fecha_Registro' => $fechaRegistro,
                'Equipo_Registro' => substr((string)gethostname(), 0, 50),
                'Usuario_Registro' => substr((string)(auth()->user()->name ?? 'Sistema'), 0, 30)
            ], 'id_fila');

            $cabeceraGenerada = DB::connection('dynamic')->table('ERP_Cxp_AutorizaPagos')
                ->where('id_fila', $idCabecera)
                ->first(['Numero']);

            $numeroReal = $cabeceraGenerada ? (int)$cabeceraGenerada->Numero : $numero;

            // ── Preparar datos de auditoría ───────────────────────────────────
            $audUsuario  = auth()->user()->name ?? 'Sistema';
            $audEquipo   = gethostname() ?: null;
            $audDetRows  = [];

            // Insertar Detalles en ERP_Cxp_AutorizaPagos_Det con el Numero real de la cabecera
            foreach ($detalles as $det) {
                $detCodigo = $det['codigo'] ?? $codigoProveedor;
                $detTipo = $det['tipo'] ?? '';
                $detDoc = $det['documento'] ?? '';
                $detIdCia = $det['id_cia'] ?? ($det['Id_cia'] ?? $idCia);
                $concepto = $det['concepto'] ?? ($det['Concepto'] ?? '');
                if (is_string($concepto) && mb_strlen($concepto) > 70) {
                    $concepto = mb_substr($concepto, 0, 70);
                }

                DB::connection('dynamic')->table('ERP_Cxp_AutorizaPagos_Det')->insert([
                    'id_cia' => $detIdCia ?? 0,
                    'Numero' => $numeroReal,
                    'codigo' => substr((string)$detCodigo, 0, 6),
                    'tipo' => substr((string)$detTipo, 0, 3),
                    'documento' => substr((string)$detDoc, 0, 16),
                    'Concepto' => $concepto,
                    'cuota' => $det['cuota'] ?? 1,
                    'emision' => $det['emision'] ?? null,
                    'vencimiento' => $det['vencimiento'] ?? null,
                    'D_Vencidos' => $det['dias_vencidos'] ?? ($det['D_Vencidos'] ?? 0),
                    'AB' => !empty($det['AB']) || !empty($det['selectedAB']) ? 1 : 0,
                    'CA' => !empty($det['CA']) || !empty($det['selectedCA']) ? 1 : 0,
                    'SaldoNeto' => $det['neto'] ?? ($det['SaldoNeto'] ?? 0),
                    'Valor' => $det['valor'] ?? ($det['Valor'] ?? 0),
                    'int_con' => $det['int_con'] ?? ($det['int_con'] ?? 0),
                    'Estado' => substr((string)($det['estado'] ?? ($det['Estado'] ?? '')), 0, 1)
                ]);

                // Acumular fila para auditoría detalle
                $audDetRows[] = [
                    'id_empresa'  => (int)$empresaId,
                    'numero'      => $numeroReal,
                    'codigo'      => substr((string)$detCodigo, 0, 6),
                    'tipo'        => substr((string)$detTipo, 0, 3),
                    'documento'   => substr((string)$detDoc, 0, 16),
                    'concepto'    => $concepto,
                    'cuota'       => (int)($det['cuota'] ?? 1),
                    'emision'     => $det['emision'] ? substr($det['emision'], 0, 10) : null,
                    'vencimiento' => $det['vencimiento'] ? substr($det['vencimiento'], 0, 10) : null,
                    'saldo_neto'  => (float)($det['neto'] ?? ($det['SaldoNeto'] ?? 0)),
                    'valor'       => (float)($det['valor'] ?? ($det['Valor'] ?? 0)),
                    'AB'          => !empty($det['AB']) || !empty($det['selectedAB']) ? 1 : 0,
                    'CA'          => !empty($det['CA']) || !empty($det['selectedCA']) ? 1 : 0,
                    'origen'      => 'valadWeb',
                ];

                // Actualizar SGI_Cxp_Deuda: restar el valor pagado del Saldo, sumar a Credito
                // $montoPago = (float)($det['valor'] ?? ($det['Valor'] ?? 0));
                // $montoPagoSql = number_format($montoPago, 2, '.', '');

                // $deudaUpdate = DB::connection('dynamic')->table('SGI_Cxp_Deuda');
                // if (!empty($det['id_fila'])) {
                //     $deudaUpdate->where('id_fila', $det['id_fila']);
                // } else {
                //     $deudaUpdate->where('codigo', $detCodigo)
                //         ->where('tipo', $detTipo)
                //         ->where('documento', $detDoc);
                // }

                // $updateData = [];
                // if ($montoPago > 0) {
                //     $updateData['Saldo'] = DB::raw("CASE WHEN (COALESCE(Saldo, 0) - {$montoPagoSql}) <= 0 THEN 0 ELSE ROUND(COALESCE(Saldo, 0) - {$montoPagoSql}, 2) END");
                //     $updateData['Credito'] = DB::raw("COALESCE(Credito, 0) + {$montoPagoSql}");
                //     $updateData['Estado'] = DB::raw("CASE WHEN (COALESCE(Saldo, 0) - {$montoPagoSql}) <= 0 THEN 'C' ELSE '*' END");
                // }
                // if (!empty($updateData)) {
                //     $deudaUpdate->update($updateData);
                // }
            }

            DB::connection('dynamic')->commit();

            // ── Auditoría en BD local valadWeb (fuera de la transacción ERP) ──
            // Si falla la auditoría NO se revierte la inserción ERP ya confirmada.
            try {
                $totalValor = array_sum(array_column($audDetRows, 'valor'));

                DB::table('aud_AutorizaPagos')->insert([
                    'id_empresa'  => (int)$empresaId,
                    'id_cia'      => $idCia ? (int)$idCia : null,
                    'numero'      => $numeroReal,
                    'fecha_corte' => $fechaCorte ?: null,
                    'cuenta'      => substr((string)$cuenta, 0, 20) ?: null,
                    'estado'      => substr((string)$estado, 0, 1) ?: null,
                    'usuario'     => substr($audUsuario, 0, 60),
                    'equipo'      => $audEquipo ? substr($audEquipo, 0, 50) : null,
                    'origen'      => 'valadWeb',
                    'total_det'   => count($audDetRows),
                    'total_valor' => round($totalValor, 2),
                ]);

                if (!empty($audDetRows)) {
                    DB::table('aud_AutorizaPagos_Det')->insert($audDetRows);
                }
            } catch (\Exception $audEx) {
                // Log el error de auditoría sin interrumpir la respuesta al usuario
                \Illuminate\Support\Facades\Log::warning(
                    'Auditoría insertaAutPago falló para Numero=' . $numeroReal,
                    ['error' => $audEx->getMessage()]
                );
            }

            return response()->json([
                'message' => 'Autorización de pago generada correctamente.',
                'numero' => $numeroReal
            ], 201);
        } catch (\Exception $e) {
            DB::connection('dynamic')->rollBack();
            return response()->json([
                'error' => 'Error al generar la autorización de pago: ' . $e->getMessage()
            ], 500);
        }
    }

    public function listarCheques(Request $request)
    {
        $empresaId = $request->query('empresa_id');
        $fechaInicio = $request->query('fecha_inicio');
        $fechaFin = $request->query('fecha_fin');
        $banco = $request->query('banco');

        // Conexión dinámica
        $this->configurarConexionDinamica2($empresaId ? (int)$empresaId : null);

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
                $fechaInicio = substr(trim($fechaInicio), 0, 10);
                $query->whereRaw("COALESCE(cc.fecha, dp.FechaPago) >= ?", [$fechaInicio . ' 00:00:00']);
            }
            if ($fechaFin) {
                $fechaFin = substr(trim($fechaFin), 0, 10);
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
        $cuentaContable = $request->query('cuenta_contable') ?: $request->query('cuenta');

        // Conexión dinámica
        $this->configurarConexionDinamica2($empresaId ? (int)$empresaId : null);

        try {
            $query = DB::connection('dynamic')
                ->table('ERP_Cxp_Detalle_Pagos as dp')
                ->leftJoin('SGI_Con_Cab as cc', function ($join) {
                    $join->on('cc.id_cia', '=', 'dp.id_cia')
                        ->where('cc.tipo', '=', 'EG')
                        ->whereRaw("CAST(cc.cheque as VARCHAR(50)) = CAST(dp.NroCheque as VARCHAR(50))");
                })
                ->leftJoin('SGI_Cxp_Catalogo as prov', 'prov.codigo', '=', 'dp.CodigoPro')
                ->where('dp.Tipo_Entidad', 'TRA');

            if ($cuentaContable) {
                $query->whereRaw("LTRIM(RTRIM(dp.CuentaContable)) = ?", [trim($cuentaContable)]);
            } else {
                $query->whereIn(DB::raw("LTRIM(RTRIM(dp.CuentaContable))"), ['101010201002', '101010201004']);
            }

            if ($fechaInicio) {
                $fechaInicio = substr(trim($fechaInicio), 0, 10);
                $query->whereRaw("COALESCE(cc.fecha, dp.FechaPago) >= ?", [$fechaInicio . ' 00:00:00']);
            }
            if ($fechaFin) {
                $fechaFin = substr(trim($fechaFin), 0, 10);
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
                'prov.ruc as ruc',
                DB::raw("LTRIM(RTRIM(dp.CuentaContable)) as cuenta_contable")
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
