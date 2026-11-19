
<?php
require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$c = new \App\Http\Controllers\DetallePagoController();
$m = new ReflectionMethod($c, "configurarConexionDinamica");
$m->setAccessible(true);
$m->invoke($c, 1);

echo "=== Test autPagosHist Query ===\n";
$codigoProveedor = '000056';
$fechaCorte = '2026-09-09';

$query = DB::connection('dynamic')
    ->table('ERP_Cxp_AutorizaPagos as ap')
    ->join('ERP_Cxp_AutorizaPagos_Det as det', 'det.Numero', '=', 'ap.Numero')
    ->leftJoin('SGI_Cxp_Catalogo as prov', 'prov.codigo', '=', 'det.codigo')
    ->where('det.codigo', '=', $codigoProveedor)
    ->groupBy(
        'ap.id_fila',
        'ap.Numero',
        'ap.FechaCorte',
        'ap.TipoCorte',
        'ap.cuenta',
        'ap.Estado',
        'ap.Fecha_Registro',
        'ap.Usuario_Registro',
        'ap.Equipo_Registro'
    )
    ->orderByDesc('ap.FechaCorte')
    ->select([
        'ap.id_fila',
        'ap.Numero as numero',
        'ap.FechaCorte as fecha_corte',
        'ap.TipoCorte as tipo_corte',
        'ap.cuenta',
        'ap.Estado as estado',
        'ap.Fecha_Registro as fecha_registro',
        'ap.Usuario_Registro as usuario_registro',
        'ap.Equipo_Registro as equipo_registro',
        DB::raw('COUNT(det.id_fila) as total_documentos'),
        DB::raw('SUM(det.Valor) as total_valor')
    ]);

$hist = $query->limit(5)->get();
dump($hist);

echo "=== Test autPagosDetalles Query for Numero = {$hist->first()->numero} ===\n";
$detalles = DB::connection('dynamic')
    ->table('ERP_Cxp_AutorizaPagos_Det as det')
    ->leftJoin('SGI_Cxp_Catalogo as prov', 'prov.codigo', '=', 'det.codigo')
    ->where('det.Numero', '=', $hist->first()->numero)
    ->where('det.codigo', '=', $codigoProveedor)
    ->select([
        'det.id_fila',
        'det.Numero as numero',
        'det.codigo',
        'prov.nombre as proveedor_nombre',
        'det.tipo',
        'det.documento',
        'det.Concepto as concepto',
        'det.cuota',
        'det.emision',
        'det.vencimiento',
        'det.SaldoNeto as saldo_neto',
        'det.D_Vencidos as dias_vencidos',
        'det.D_x_Vencer as dias_por_vencer',
        'det.AB as abono',
        'det.CA as cancelado',
        'det.Valor as valor',
        'det.Estado as estado'
    ])
    ->get();
dump($detalles);

unlink(__FILE__);
