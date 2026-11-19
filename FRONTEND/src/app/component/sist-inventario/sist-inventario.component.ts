import { Component, OnInit, ElementRef, ViewChild, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgxPaginationModule } from 'ngx-pagination';
import { ApiService } from '../../services/api.service';
import Swal from 'sweetalert2';

declare const bootstrap: any;

export interface EquipoItem {
  id?: number;
  tipo: string;
  nombre_pc: string;
  ip?: string;
  marca?: string;
  modelo?: string;
  serie?: string;
  responsable?: string;
  ubicacion?: string;
  observaciones?: string;
  contrasena?: string;
  procesador?: string;
  memoria?: string;
  sistema_operativo?: string;
  disco?: string;
  observacion_disco?: string;
  antivirus?: string;
  lugar?: string;
  estado?: string;
  created_at?: string;
  updated_at?: string;
}

@Component({
  selector: 'app-sistemas',
  standalone: true,
  imports: [CommonModule, FormsModule, NgxPaginationModule],
  templateUrl: './sist-inventario.component.html',
  styleUrl: './sist-inventario.component.css'
})
export class SistemasComponent implements OnInit, AfterViewInit {
  @ViewChild('equipoModal') equipoModal!: ElementRef;
  @ViewChild('detalleModal') detalleModal!: ElementRef;

  listEquipos: EquipoItem[] = [];
  listEquiposFiltrados: EquipoItem[] = [];
  tiposDisponibles: string[] = ['PC', 'Laptop', 'Servidor', 'Impresora', 'Switch / Router', 'Otro'];
  lugaresDisponibles: string[] = [];

  loading: boolean = false;
  saving: boolean = false;
  paginaActual: number = 1;
  itemsPorPagina: number = 10;

  // Filtros
  filtroTexto: string = '';
  filtroTipo: string = '';
  filtroLugar: string = '';

  // Formulario Crear / Editar
  isEditing: boolean = false;
  equipoForm: EquipoItem = this.getEmptyEquipo();
  selectedEquipo: EquipoItem | null = null;

  private equipoModalInstance: any;
  private detalleModalInstance: any;

  constructor(private apiService: ApiService) {}

  ngOnInit(): void {
    this.cargarEquipos();
    this.cargarFiltrosAuxiliares();
  }

  ngAfterViewInit(): void {
    if (typeof bootstrap !== 'undefined') {
      if (this.equipoModal) {
        this.equipoModalInstance = new bootstrap.Modal(this.equipoModal.nativeElement);
      }
      if (this.detalleModal) {
        this.detalleModalInstance = new bootstrap.Modal(this.detalleModal.nativeElement);
      }
    }
  }

  getEmptyEquipo(): EquipoItem {
    return {
      tipo: 'PC',
      nombre_pc: '',
      ip: '',
      marca: '',
      modelo: '',
      serie: '',
      responsable: '',
      ubicacion: '',
      observaciones: '',
      contrasena: '',
      procesador: '',
      memoria: '',
      sistema_operativo: '',
      disco: '',
      observacion_disco: '',
      antivirus: 'Activo',
      lugar: ''
    };
  }

  cargarEquipos(): void {
    this.loading = true;
    this.apiService.getInventarioEquipos().subscribe({
      next: (data: EquipoItem[]) => {
        this.listEquipos = data || [];
        this.aplicarFiltros();
        this.actualizarLugaresDesdeEquipos();
        this.loading = false;
      },
      error: (err) => {
        console.error('Error cargando equipos:', err);
        this.loading = false;
        Swal.fire('Error', 'No se pudieron cargar los equipos del inventario', 'error');
      }
    });
  }

  cargarFiltrosAuxiliares(): void {
    this.apiService.getInventarioLugares().subscribe({
      next: (lugares: string[]) => {
        if (lugares && lugares.length > 0) {
          this.lugaresDisponibles = Array.from(new Set([...this.lugaresDisponibles, ...lugares]));
        }
      },
      error: () => {}
    });

    this.apiService.getInventarioTipos().subscribe({
      next: (tipos: string[]) => {
        if (tipos && tipos.length > 0) {
          this.tiposDisponibles = Array.from(new Set([...this.tiposDisponibles, ...tipos]));
        }
      },
      error: () => {}
    });
  }

  actualizarLugaresDesdeEquipos(): void {
    const lugares = this.listEquipos
      .map(e => e.lugar)
      .filter((l): l is string => !!l && l.trim().length > 0);
    this.lugaresDisponibles = Array.from(new Set([...this.lugaresDisponibles, ...lugares])).sort();
  }

  aplicarFiltros(): void {
    const texto = (this.filtroTexto || '').toLowerCase().trim();
    const tipo = (this.filtroTipo || '').trim();
    const lugar = (this.filtroLugar || '').trim();

    this.listEquiposFiltrados = this.listEquipos.filter(e => {
      const matchTipo = !tipo || e.tipo === tipo;
      const matchLugar = !lugar || e.lugar === lugar;
      const matchTexto = !texto ||
        (e.nombre_pc && e.nombre_pc.toLowerCase().includes(texto)) ||
        (e.ip && e.ip.toLowerCase().includes(texto)) ||
        (e.responsable && e.responsable.toLowerCase().includes(texto)) ||
        (e.marca && e.marca.toLowerCase().includes(texto)) ||
        (e.modelo && e.modelo.toLowerCase().includes(texto)) ||
        (e.serie && e.serie.toLowerCase().includes(texto)) ||
        (e.ubicacion && e.ubicacion.toLowerCase().includes(texto)) ||
        (e.lugar && e.lugar.toLowerCase().includes(texto)) ||
        (e.procesador && e.procesador.toLowerCase().includes(texto)) ||
        (e.sistema_operativo && e.sistema_operativo.toLowerCase().includes(texto));

      return matchTipo && matchLugar && matchTexto;
    });

    this.paginaActual = 1;
  }

  limpiarFiltros(): void {
    this.filtroTexto = '';
    this.filtroTipo = '';
    this.filtroLugar = '';
    this.aplicarFiltros();
  }

  private getEquipoModal(): any {
    if (typeof bootstrap !== 'undefined' && this.equipoModal) {
      return bootstrap.Modal.getOrCreateInstance(this.equipoModal.nativeElement);
    }
    return this.equipoModalInstance;
  }

  private getDetalleModal(): any {
    if (typeof bootstrap !== 'undefined' && this.detalleModal) {
      return bootstrap.Modal.getOrCreateInstance(this.detalleModal.nativeElement);
    }
    return this.detalleModalInstance;
  }

  // --- Modal Crear / Editar ---
  abrirModalCrear(): void {
    this.isEditing = false;
    this.equipoForm = this.getEmptyEquipo();
    const modal = this.getEquipoModal();
    if (modal) {
      modal.show();
    }
  }

  abrirModalEditar(equipo: EquipoItem): void {
    this.isEditing = true;
    this.equipoForm = { ...equipo };
    const modal = this.getEquipoModal();
    if (modal) {
      modal.show();
    }
  }

  cerrarModalEquipo(): void {
    const modal = this.getEquipoModal();
    if (modal) {
      modal.hide();
    }
    this.limpiarBackdrop();
  }

  private limpiarBackdrop(): void {
    setTimeout(() => {
      const anyModalOpen = document.querySelectorAll('.modal.show').length > 0;
      if (!anyModalOpen) {
        document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
        document.body.classList.remove('modal-open');
        document.body.style.removeProperty('overflow');
        document.body.style.removeProperty('padding-right');
      }
    }, 150);
  }

  guardarEquipo(): void {
    if (!this.equipoForm.nombre_pc || !this.equipoForm.nombre_pc.trim()) {
      Swal.fire('Atención', 'El campo "Nombre PC" es obligatorio', 'warning');
      return;
    }

    if (!this.equipoForm.tipo || !this.equipoForm.tipo.trim()) {
      Swal.fire('Atención', 'El campo "Tipo" es obligatorio', 'warning');
      return;
    }

    this.saving = true;

    if (this.isEditing && this.equipoForm.id) {
      // Actualizar
      this.apiService.putInventarioEquipo(this.equipoForm.id, this.equipoForm).subscribe({
        next: (res) => {
          this.saving = false;
          this.cerrarModalEquipo();
          Swal.fire('Éxito', 'Equipo actualizado correctamente', 'success');
          this.cargarEquipos();
        },
        error: (err) => {
          this.saving = false;
          console.error('Error actualizando:', err);
          Swal.fire('Error', err?.error?.message || 'No se pudo actualizar el equipo', 'error');
        }
      });
    } else {
      // Crear
      this.apiService.postInventarioEquipo(this.equipoForm).subscribe({
        next: (res) => {
          this.saving = false;
          this.cerrarModalEquipo();
          Swal.fire('Éxito', 'Equipo registrado correctamente', 'success');
          this.cargarEquipos();
        },
        error: (err) => {
          this.saving = false;
          console.error('Error guardando:', err);
          Swal.fire('Error', err?.error?.message || 'No se pudo registrar el equipo', 'error');
        }
      });
    }
  }

  // --- Ver Detalle ---
  verDetalle(equipo: EquipoItem): void {
    this.selectedEquipo = equipo;
    const modal = this.getDetalleModal();
    if (modal) {
      modal.show();
    }
  }

  cerrarModalDetalle(): void {
    const modal = this.getDetalleModal();
    if (modal) {
      modal.hide();
    }
    this.limpiarBackdrop();
  }

  // --- Desactivar ---
  desactivarEquipo(equipo: EquipoItem): void {
    if (!equipo.id) return;

    Swal.fire({
      title: '¿Desactivar equipo?',
      html: `¿Está seguro de desactivar el equipo <strong>${equipo.nombre_pc}</strong> (${equipo.responsable || 'Sin responsable'})?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#6c757d',
      confirmButtonText: '<i class="bi bi-trash"></i> Sí, desactivar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.apiService.deleteInventarioEquipo(equipo.id!).subscribe({
          next: () => {
            Swal.fire('Desactivado', 'El equipo ha sido desactivado del inventario', 'success');
            this.cargarEquipos();
          },
          error: (err) => {
            console.error('Error desactivando equipo:', err);
            Swal.fire('Error', 'No se pudo desactivar el equipo', 'error');
          }
        });
      }
    });
  }

  // Contadores para dashboard / stats
  get totalEquipos(): number {
    return this.listEquipos.length;
  }

  get totalPcs(): number {
    return this.listEquipos.filter(e => (e.tipo || '').toUpperCase() === 'PC').length;
  }

  get totalLaptops(): number {
    return this.listEquipos.filter(e => (e.tipo || '').toUpperCase().includes('LAPTOP')).length;
  }

  get totalLugares(): number {
    return this.lugaresDisponibles.length;
  }
}
