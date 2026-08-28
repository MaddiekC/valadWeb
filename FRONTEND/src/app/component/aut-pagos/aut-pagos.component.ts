import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../services/api.service';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { NgxPaginationModule } from 'ngx-pagination';
import { FormsModule } from '@angular/forms';
import { HasPermissionDirective } from '../../services/has-permission.directive';

interface FacturaDeuda {
  id_fila: number;
  numero: string;
  documento: string;
  motivo: string;
  concepto: string;
  tipo: string;
  cuota: number | string;
  emision: string;
  vencimiento: string;
  saldo: number;
  valor: number;
  estado: string | number;
  dias_vencidos: number;
}

interface ProviderCupos {
  id_fila: number;
  codigo: string;
  nombre: string;
  cupo: number;
  valor: number;
  pago: number;
  saldo: number;
}

@Component({
  selector: 'app-aut-pagos',
  standalone: true,
  imports: [CommonModule, RouterModule, NgxPaginationModule, FormsModule, HasPermissionDirective],
  templateUrl: './aut-pagos.component.html',
  styleUrl: './aut-pagos.component.css'
})
export class AutPagosComponent implements OnInit {
  empresas: any[] = [];
  empresaSeleccionada: number = 0;
  
  fechaCorte: string = '';
  filtroProveedor: string = '';
  filtroNumero: string = '';
  
  todosLosProveedores: ProviderCupos[] = [];
  proveedoresFiltrados: ProviderCupos[] = [];
  proveedorSeleccionado: ProviderCupos | null = null;

  todasLasFacturas: FacturaDeuda[] = [];
  facturasFiltradas: FacturaDeuda[] = [];
  
  // paginación
  paginaActualProveedores: number = 1;
  itemsPorPaginaProveedores: number = 10;
  paginaActualFacturas: number = 1;
  itemsPorPaginaFacturas: number = 10;

  constructor(private apiService: ApiService) {}

  ngOnInit(): void {
    this.fechaCorte = this.formatDate(new Date());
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
        this.empresas = data.filter((e: any) => e.Base_sqlServer && e.Base_sqlServer.trim() !== '');
        
        if (this.empresas.length > 0) {
          const defaultEmp = this.empresas.find(e => e.Base_sqlServer.toLowerCase().includes('valad')) 
                            || this.empresas[0];
          this.empresaSeleccionada = defaultEmp.idEmpresa;
          this.cargarProveedores();
        }
      },
      error: (err) => {
        console.error('Error al cargar empresas', err);
      }
    });
  }

  cargarProveedores(): void {
    if (!this.empresaSeleccionada) return;
    this.apiService.getCuposProv(this.empresaSeleccionada).subscribe({
      next: (data: ProviderCupos[]) => {
        this.todosLosProveedores = data;
        this.aplicarFiltrosProveedores();
        
        // Si hay proveedores, seleccionar el primero por defecto
        if (this.proveedoresFiltrados.length > 0) {
          this.seleccionarProveedor(this.proveedoresFiltrados[0]);
        } else {
          this.proveedorSeleccionado = null;
          this.todasLasFacturas = [];
          this.facturasFiltradas = [];
        }
      },
      error: (err) => {
        console.error('Error al cargar proveedores', err);
        this.todosLosProveedores = [];
        this.proveedoresFiltrados = [];
        this.proveedorSeleccionado = null;
        this.todasLasFacturas = [];
        this.facturasFiltradas = [];
      }
    });
  }

  seleccionarProveedor(prov: ProviderCupos): void {
    this.proveedorSeleccionado = prov;
    this.cargarFacturas();
  }

  cargarFacturas(): void {
    if (!this.empresaSeleccionada || !this.proveedorSeleccionado) {
      this.todasLasFacturas = [];
      this.facturasFiltradas = [];
      return;
    }
    this.apiService.getAutPagos(
      this.empresaSeleccionada, 
      this.fechaCorte,  
      this.proveedorSeleccionado.codigo
    ).subscribe({
      next: (data: FacturaDeuda[]) => {
        this.todasLasFacturas = data;
        console.log('Facturas cargadas:', this.todasLasFacturas);
        this.aplicarFiltrosFacturas();
      },
      error: (err) => {
        console.error('Error al cargar autorizaciones de pagos', err);
        this.todasLasFacturas = [];
        this.facturasFiltradas = [];
      }
    });
  }

  aplicarFiltrosProveedores(): void {
    const query = this.filtroProveedor ? this.filtroProveedor.toLowerCase().trim() : '';
    if (!query) {
      this.proveedoresFiltrados = [...this.todosLosProveedores];
    } else {
      this.proveedoresFiltrados = this.todosLosProveedores.filter(p => 
        (p.codigo && String(p.codigo).toLowerCase().includes(query)) ||
        (p.nombre && String(p.nombre).toLowerCase().includes(query))
      );
    }
    this.paginaActualProveedores = 1;
  }

  aplicarFiltrosFacturas(): void {
    const query = this.filtroNumero ? this.filtroNumero.toLowerCase().trim() : '';
    if (!query) {
      this.facturasFiltradas = [...this.todasLasFacturas];
    } else {
      this.facturasFiltradas = this.todasLasFacturas.filter(f => 
        (f.numero.includes(query))||(f.documento && String(f.documento).toLowerCase().includes(query))
      );
    }
    this.paginaActualFacturas = 1;
  }

  onEmpresaChange(): void {
    this.proveedorSeleccionado = null;
    this.cargarProveedores();
  }

  onFechaChange(): void {
    if (this.proveedorSeleccionado) {
      this.cargarFacturas();
    }
  }
}
