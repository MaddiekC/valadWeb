<?php

namespace App\Http\Controllers;

use App\Models\InventarioEquipo;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class InventarioEquipoController extends Controller
{
    /**
     * Listar todos los equipos activos
     */
    public function index(Request $request)
    {
        try {
            $query = InventarioEquipo::where('estado', 'A');

            // Filtro por tipo
            if ($request->has('tipo') && $request->tipo !== '') {
                $query->where('tipo', $request->tipo);
            }

            // Filtro por lugar
            if ($request->has('lugar') && $request->lugar !== '') {
                $query->where('lugar', $request->lugar);
            }

            // Búsqueda general
            if ($request->has('buscar') && $request->buscar !== '') {
                $buscar = $request->buscar;
                $query->where(function ($q) use ($buscar) {
                    $q->where('nombre_pc', 'LIKE', "%{$buscar}%")
                      ->orWhere('ip', 'LIKE', "%{$buscar}%")
                      ->orWhere('responsable', 'LIKE', "%{$buscar}%")
                      ->orWhere('serie', 'LIKE', "%{$buscar}%")
                      ->orWhere('marca', 'LIKE', "%{$buscar}%")
                      ->orWhere('ubicacion', 'LIKE', "%{$buscar}%")
                      ->orWhere('lugar', 'LIKE', "%{$buscar}%");
                });
            }

            $equipos = $query->orderBy('nombre_pc')->get();
            return response()->json($equipos);
        } catch (\Throwable $e) {
            Log::error('Error listando equipos: ' . $e->getMessage());
            return response()->json(['message' => 'Error al obtener los equipos', 'error' => $e->getMessage()], 500);
        }
    }

    /**
     * Obtener un equipo por ID
     */
    public function show($id)
    {
        try {
            $equipo = InventarioEquipo::findOrFail($id);
            return response()->json($equipo);
        } catch (\Throwable $e) {
            Log::error('Error obteniendo equipo: ' . $e->getMessage());
            return response()->json(['message' => 'Equipo no encontrado'], 404);
        }
    }

    /**
     * Crear un nuevo equipo
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'tipo' => 'required|string|max:50',
            'nombre_pc' => 'required|string|max:100',
            'ip' => 'nullable|string|max:50',
            'marca' => 'nullable|string|max:100',
            'modelo' => 'nullable|string|max:100',
            'serie' => 'nullable|string|max:100',
            'responsable' => 'nullable|string|max:200',
            'ubicacion' => 'nullable|string|max:200',
            'observaciones' => 'nullable|string|max:500',
            'contrasena' => 'nullable|string|max:200',
            'procesador' => 'nullable|string|max:200',
            'memoria' => 'nullable|string|max:100',
            'sistema_operativo' => 'nullable|string|max:200',
            'disco' => 'nullable|string|max:200',
            'observacion_disco' => 'nullable|string|max:500',
            'antivirus' => 'nullable|string|max:100',
            'lugar' => 'nullable|string|max:200',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            $data = $request->only([
                'tipo', 'nombre_pc', 'ip', 'marca', 'modelo', 'serie',
                'responsable', 'ubicacion', 'observaciones', 'contrasena',
                'procesador', 'memoria', 'sistema_operativo', 'disco',
                'observacion_disco', 'antivirus', 'lugar'
            ]);
            $data['estado'] = 'A';

            $equipo = InventarioEquipo::create($data);
            return response()->json($equipo, 201);
        } catch (\Throwable $e) {
            Log::error('Error creando equipo: ' . $e->getMessage());
            return response()->json(['message' => 'Error al crear el equipo', 'error' => $e->getMessage()], 500);
        }
    }

    /**
     * Actualizar un equipo existente
     */
    public function update(Request $request, $id)
    {
        $validator = Validator::make($request->all(), [
            'tipo' => 'sometimes|required|string|max:50',
            'nombre_pc' => 'sometimes|required|string|max:100',
            'ip' => 'nullable|string|max:50',
            'marca' => 'nullable|string|max:100',
            'modelo' => 'nullable|string|max:100',
            'serie' => 'nullable|string|max:100',
            'responsable' => 'nullable|string|max:200',
            'ubicacion' => 'nullable|string|max:200',
            'observaciones' => 'nullable|string|max:500',
            'contrasena' => 'nullable|string|max:200',
            'procesador' => 'nullable|string|max:200',
            'memoria' => 'nullable|string|max:100',
            'sistema_operativo' => 'nullable|string|max:200',
            'disco' => 'nullable|string|max:200',
            'observacion_disco' => 'nullable|string|max:500',
            'antivirus' => 'nullable|string|max:100',
            'lugar' => 'nullable|string|max:200',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            $equipo = InventarioEquipo::findOrFail($id);
            $equipo->update($request->only([
                'tipo', 'nombre_pc', 'ip', 'marca', 'modelo', 'serie',
                'responsable', 'ubicacion', 'observaciones', 'contrasena',
                'procesador', 'memoria', 'sistema_operativo', 'disco',
                'observacion_disco', 'antivirus', 'lugar'
            ]));
            return response()->json($equipo);
        } catch (\Throwable $e) {
            Log::error('Error actualizando equipo: ' . $e->getMessage());
            return response()->json(['message' => 'Error al actualizar el equipo', 'error' => $e->getMessage()], 500);
        }
    }

    /**
     * Desactivar un equipo (soft delete con estado = 'I')
     */
    public function destroy($id)
    {
        try {
            $equipo = InventarioEquipo::findOrFail($id);
            $equipo->estado = 'I';
            $equipo->save();
            return response()->json(['message' => 'Equipo desactivado correctamente']);
        } catch (\Throwable $e) {
            Log::error('Error desactivando equipo: ' . $e->getMessage());
            return response()->json(['message' => 'Error al desactivar el equipo', 'error' => $e->getMessage()], 500);
        }
    }

    /**
     * Obtener los tipos distintos de equipos (para filtros)
     */
    public function tipos()
    {
        try {
            $tipos = InventarioEquipo::where('estado', 'A')
                ->select('tipo')
                ->distinct()
                ->orderBy('tipo')
                ->pluck('tipo');
            return response()->json($tipos);
        } catch (\Throwable $e) {
            return response()->json([], 200);
        }
    }

    /**
     * Obtener los lugares distintos (para filtros)
     */
    public function lugares()
    {
        try {
            $lugares = InventarioEquipo::where('estado', 'A')
                ->whereNotNull('lugar')
                ->where('lugar', '!=', '')
                ->select('lugar')
                ->distinct()
                ->orderBy('lugar')
                ->pluck('lugar');
            return response()->json($lugares);
        } catch (\Throwable $e) {
            return response()->json([], 200);
        }
    }
}
