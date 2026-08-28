import { Component, ElementRef, ViewChild, OnInit, AfterViewInit } from '@angular/core';
import { ApiService } from '../../services/api.service';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { NgxPaginationModule } from 'ngx-pagination';
import { FormsModule } from '@angular/forms';
import { HasPermissionDirective } from '../../services/has-permission.directive';

// bootstrap is loaded globally (from Bootstrap JS). Declare for TypeScript.
declare const bootstrap: any;

interface Transaccion {
  id_fila: number;
  num_comp: string;
  fecha_pago: string;
  beneficiario: string;
  banco: string;
  concepto: string;
  valor: number;
  nro_cuenta: string;
  ruc: string;
}

@Component({
  selector: 'app-ordp-transacciones',
  standalone: true,
  imports: [CommonModule, RouterModule, NgxPaginationModule, FormsModule, HasPermissionDirective],
  templateUrl: './ordp-transacciones.component.html',
  styleUrl: './ordp-transacciones.component.css'
})
export class OrdpTransaccionesComponent implements OnInit, AfterViewInit {
  @ViewChild('confirmModal') confirmModal!: ElementRef;
  private modalInstance: any;
  private pendingDeleteId!: number;

  username: string = '';
  
  empresas: any[] = [];
  empresaSeleccionada: number = 0;
  filtroBusqueda: string = '';
  
  todasLasTransacciones: Transaccion[] = [];
  transaccionesFiltradas: Transaccion[] = [];
  
  // filtros de fecha y banco
  fechaInicio: string = '';
  fechaFin: string = '';
  bancoSeleccionado: string = '';
  bancosDisponibles: string[] = [];
  
  // paginación
  paginaActual: number = 1;
  itemsPorPagina: number = 15;

  errorMensajeNuevo: string = '';
  clearError() {
    this.errorMensajeNuevo = '';
  }

  @ViewChild('miModal') miModalEl!: ElementRef<HTMLDivElement>;

  constructor(private apiService: ApiService) {}

  ngOnInit(): void {
    const hoy = new Date();
    const ayer = new Date();
    ayer.setDate(hoy.getDate() - 1);
    
    this.fechaInicio = this.formatDate(ayer);
    this.fechaFin = this.formatDate(hoy);

    this.cargarEmpresas();
  }

  formatDate(date: Date): string {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  cargarEmpresas(): void {
    this.apiService.getEmpresas().subscribe({
      next: (data) => {
        // Filtrar empresas que tengan Base_sqlServer definida
        this.empresas = data.filter((e: any) => e.Base_sqlServer && e.Base_sqlServer.trim() !== '');
        
        if (this.empresas.length > 0) {
          // Buscamos si existe alguna base con el nombre VALAD para ponerla por defecto
          const defaultEmp = this.empresas.find(e => e.Base_sqlServer.toLowerCase().includes('valad')) 
                            || this.empresas[0];
          this.empresaSeleccionada = defaultEmp.idEmpresa;
          this.cargarTransacciones();
        }
      },
      error: (err) => {
        console.error('Error al cargar empresas', err);
      }
    });
  }

  cargarTransacciones(): void {
    if (!this.empresaSeleccionada) return;
    this.apiService.getPagosTransacciones(this.empresaSeleccionada, this.fechaInicio, this.fechaFin).subscribe({
      next: (data: Transaccion[]) => {
        this.todasLasTransacciones = data;
        
        // Extraer bancos únicos
        const bancosSet = new Set(data.map(t => t.banco).filter(b => b && b.trim() !== ''));
        this.bancosDisponibles = Array.from(bancosSet).sort();

        this.aplicarFiltros();
      },
      error: (err) => {
        console.error('Error al cargar transacciones', err);
        this.todasLasTransacciones = [];
        this.transaccionesFiltradas = [];
        this.bancosDisponibles = [];
      }
    });
  }

  aplicarFiltros(): void {
    let filtrados = [...this.todasLasTransacciones];

    // Filtrar por banco seleccionado
    if (this.bancoSeleccionado) {
      filtrados = filtrados.filter(t => t.banco === this.bancoSeleccionado);
    }

    // Filtrar por término de búsqueda
    const query = this.filtroBusqueda ? this.filtroBusqueda.toLowerCase().trim() : '';
    if (query) {
      filtrados = filtrados.filter(t => {
        const numComp = t.num_comp ? String(t.num_comp).toLowerCase() : '';
        const beneficiario = t.beneficiario ? String(t.beneficiario).toLowerCase() : '';
        const nroCuenta = t.nro_cuenta ? String(t.nro_cuenta).toLowerCase() : '';
        const ruc = t.ruc ? String(t.ruc).toLowerCase() : '';
        
        return numComp.includes(query) ||
               beneficiario.includes(query) ||
               nroCuenta.includes(query) ||
               ruc.includes(query);
      });
    }

    this.transaccionesFiltradas = filtrados;
    this.paginaActual = 1; // Resetear paginación al filtrar
  }

  onEmpresaChange(): void {
    this.cargarTransacciones();
  }

  onFechaChange(): void {
    this.cargarTransacciones();
  }

  ngAfterViewInit(): void {
    this.modalInstance = new bootstrap.Modal(this.confirmModal.nativeElement);
    const tooltipTriggerList = Array.from(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
    tooltipTriggerList.forEach((tooltipTriggerEl: Element) => {
      new bootstrap.Tooltip(tooltipTriggerEl);
    });
  }

  openConfirmModal(id: number) {
    this.pendingDeleteId = id;
    this.modalInstance.show();
  }

  confirmDelete() {
    this.modalInstance.hide();
  }

  cancelDelete() {
    this.modalInstance.hide();
  }

  startEdit(id: number) {
    // Método para iniciar edición
  }
}
