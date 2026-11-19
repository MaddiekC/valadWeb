<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class InventarioEquipo extends Model
{
    protected $connection = 'sqlsrv';
    protected $table = 'Sist_Inventario_Equipos';
    protected $primaryKey = 'id';

    public $incrementing = true;
    public $timestamps = true;

    const CREATED_AT = 'created_at';
    const UPDATED_AT = 'updated_at';

    protected $fillable = [
        'tipo',
        'nombre_pc',
        'ip',
        'marca',
        'modelo',
        'serie',
        'responsable',
        'ubicacion',
        'observaciones',
        'contrasena',
        'procesador',
        'memoria',
        'sistema_operativo',
        'disco',
        'observacion_disco',
        'antivirus',
        'lugar',
        'estado',
    ];

    protected $casts = [
        'id' => 'integer',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];
}
