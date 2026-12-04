<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\EmpresaController;
use App\Http\Controllers\DetallePagoController;
use App\Http\Controllers\TipoPagoController;
use App\Http\Controllers\AtsController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\InventarioEquipoController;

use Illuminate\Support\Facades\Route;


Route::group(
    [
        'prefix' => 'auth'
    ],
    function () {
        Route::post('/login', [AuthController::class, 'login'])->name('login');
        Route::post('/logout', [AuthController::class, 'logout']);
    }
);
 
Route::group(
    [
        'middleware' =>  'auth:api'
    ],
    function () {
        Route::get('/me/permissions', [AuthController::class, 'permissions']); // Transacciones
        
        Route::get('/empresas', [EmpresaController::class, 'index']); 
        Route::get('/empresas/{id}', [EmpresaController::class, 'show']); 
        
        Route::post('/ats/procesar', [AtsController::class, 'procesarAts']);
        Route::get('/ats/catalogo-retenciones', [AtsController::class, 'obtenerCatalogoRetenciones']);
        Route::put('/ats/retencion/autorizacion', [AtsController::class, 'actualizarAutorizacionRetencion']);
        Route::get('/pagosCheques', [DetallePagoController::class, 'listarCheques']);
        Route::get('/pagosTransacciones', [DetallePagoController::class, 'listarTransacciones']);
        Route::get('/autPagos', [DetallePagoController::class, 'autPagos']);
        Route::get('/autPagosAp', [DetallePagoController::class, 'autPagosAp']);
        Route::post('/insertaAutPago', [DetallePagoController::class, 'insertaAutPago']);
        Route::get('/autPagosHist', [DetallePagoController::class, 'autPagosHist']);
        Route::get('/autPagosDetalles', [DetallePagoController::class, 'autPagosDetalles']);
        Route::put('/autPagosDetalles/{id?}', [DetallePagoController::class, 'actualizaAutPagoDetalle']);
        Route::delete('/autPagosDetalles/{id?}', [DetallePagoController::class, 'eliminaAutPagoDetalle']);
        Route::delete('/autPagos/{id?}', [DetallePagoController::class, 'eliminaAutPago']);
        Route::post('/agregarDetallesAutPago', [DetallePagoController::class, 'agregarDetallesAutPago']);
        Route::get('/cuposProv', [DetallePagoController::class, 'cuposProv']);

        // Orden de Pago (TipoPagoController)
        Route::prefix('tipo-pago')->group(function () {
            Route::get('/cuposProv', [TipoPagoController::class, 'cuposProv']);
            Route::get('/autPagosAp', [TipoPagoController::class, 'autPagosAp']);
            Route::post('/insertaAutPago', [TipoPagoController::class, 'insertaAutPago']);
            Route::get('/autPagosHist', [TipoPagoController::class, 'autPagosHist']);
            Route::get('/autPagosDetalles', [TipoPagoController::class, 'autPagosDetalles']);
            Route::put('/autPagosDetalles/{id?}', [TipoPagoController::class, 'actualizaAutPagoDetalle']);
            Route::delete('/autPagosDetalles/{id?}', [TipoPagoController::class, 'eliminaAutPagoDetalle']);
            Route::delete('/autPagos/{id?}', [TipoPagoController::class, 'eliminaAutPago']);
            Route::post('/agregarDetallesAutPago', [TipoPagoController::class, 'agregarDetallesAutPago']);
        });
    
        Route::get('/usuarios', [UserController::class, 'index']); // Listar usuarios
        Route::post('/usuarios', [UserController::class, 'store']); // Crear usuario
        Route::put('/usuarios/{id}/inactive', [UserController::class, 'destroy']); // Inactivar usuario
        Route::get('/transacciones', [UserController::class, 'getTransacciones']); // Listar todas las transacciones/permisos
        Route::get('/usuarios/{id}/transacciones', [UserController::class, 'getUserTransacciones']); // Listar permisos de un usuario
        Route::put('/usuarios/{id}/transacciones', [UserController::class, 'updateUserTransacciones']); // Actualizar permisos de un usuario
        Route::get('/usuarios/{id}/empresas', [UserController::class, 'getUserEmpresas']); // Listar empresas autorizadas de un usuario
        Route::put('/usuarios/{id}/empresas', [UserController::class, 'updateUserEmpresas']); // Actualizar empresas autorizadas de un usuario

        // Inventario de Equipos
        Route::get('/inventario-equipos', [InventarioEquipoController::class, 'index']);
        Route::get('/inventario-equipos/tipos', [InventarioEquipoController::class, 'tipos']);
        Route::get('/inventario-equipos/lugares', [InventarioEquipoController::class, 'lugares']);
        Route::get('/inventario-equipos/{id}', [InventarioEquipoController::class, 'show']);
        Route::post('/inventario-equipos', [InventarioEquipoController::class, 'store']);
        Route::put('/inventario-equipos/{id}', [InventarioEquipoController::class, 'update']);
        Route::delete('/inventario-equipos/{id}', [InventarioEquipoController::class, 'destroy']);
    }
);