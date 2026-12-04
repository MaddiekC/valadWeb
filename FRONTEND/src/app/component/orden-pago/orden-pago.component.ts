import { Component, OnInit, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { ApiService } from '../../services/api.service';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { NgxPaginationModule } from 'ngx-pagination';
import { FormsModule } from '@angular/forms';
import { HasPermissionDirective } from '../../services/has-permission.directive';
import Swal from 'sweetalert2';
import { PdfService } from '../../services/pdf.service';

declare const bootstrap: any;

export interface FacturaDeuda {
  id_fila: number;
  id_cia?: number;
  codigo?: string;
  nombre_proveedor?: string;
  numero?: string;
  documento: string;
  motivo?: string;
  concepto: string;
  tipo: string;
  cuota?: number | string;
  emision: string;
  vencimiento: string;
  neto: number;
  saldo: number;
  valor: number;
  abono?: number;
  cancelado?: number;
  AB?: number | string;
  CA?: number | string;
  selectedAB?: boolean;
  selectedCA?: boolean;
  valor_cuota?: number; 
  estado: string | number;
  EstadoAp?: number | string;
  dias_vencidos: number;
}

export interface AutorizaPagoCab {
  id_fila: number;
  id_cia?: number;
  numero: string | number;
  fechacorte: string;
  cuenta: string;
  estado: string;
  total?: number;
  Fecha_Registro?: string;
  Usuario_Registro?: string;
}

export interface AutorizaPagoDet {
  id_fila: number;
  id_cia?: number;
  numero: string | number;
  codigo?: string;
  nombre?: string;
  tipo: string;
  documento: string;
  concepto: string;
  cuota?: number | string;
  emision: string;
  vencimiento: string;
  dias_vencidos: number;
  neto?: number;
  saldo?: number;
  SaldoNeto?: number;
  valor: number;
  estado: string;
  AB?: number | string;
  CA?: number | string;
  valor_cuota?: number;
  EstadoAp?: number | string;
  CodBancoPaga?: string | number;
  CodTipoPago?: string | number;
}

export interface ProviderCupos {
  id_fila: number;
  codigo: string;
  nombre: string;
  cupo: number;
  valor: number;
  pago: number;
  saldo?: number;
}

@Component({
  selector: 'app-orden-pago',
  standalone: true,
  imports: [CommonModule, RouterModule, NgxPaginationModule, FormsModule, HasPermissionDirective],
  templateUrl: './orden-pago.component.html',
  styleUrl: './orden-pago.component.css'
})
export class OrdenPagoComponent implements OnInit, AfterViewInit {
  @ViewChild('historialModal') historialModal!: ElementRef;
  private historialModalInstance: any;

  vistaHistorial: 'lista' | 'detalles' = 'lista';
  cargandoHistorial: boolean = false;
  filtroHistorial: string = '';

  autorizacionSeleccionada: AutorizaPagoCab | null = null;
  detallesAutorizacion: AutorizaPagoDet[] = [];
  cargandoDetalles: boolean = false;

  generandoAutorizacion: boolean = false;
  cuentaAutorizacion: string = '';
  mensajeExito: string = '';
  mensajeError: string = '';

  // Estado de edición de detalles en el historial
  editandoDetalleId: number | null = null;
  detalleEnEdicion: {
    id_fila: number;
    AB: boolean;
    CA: boolean;
    valor: number;
    neto: number;
  } | null = null;
  guardandoDetalle: boolean = false;
  eliminandoDetalleId: number | null = null;
  eliminandoAutorizacionId: number | string | null = null;
  mensajeDetalleExito: string = '';
  mensajeDetalleError: string = '';

  // Estado para agregar más registros a una autorización
  modoDetalles: 'ver' | 'agregar' = 'ver';
  proveedorParaAgregar: string = '';
  filtroProveedorParaAgregar: string = '';
  facturasPendientesParaAgregar: FacturaDeuda[] = [];
  cargandoPendientesParaAgregar: boolean = false;
  filtroPendientesParaAgregar: string = '';
  facturasParaAgregarSeleccionadas: FacturaDeuda[] = [];
  guardandoNuevosDetalles: boolean = false;

  empresas: any[] = [];
  empresaSeleccionada: number = 0;
  
  fechaCorte: string = '';
  filtroProveedor: string = '';
  filtroNumero: string = '';
  
  todosLosProveedores: ProviderCupos[] = [];
  proveedoresFiltrados: ProviderCupos[] = [];
  proveedorSeleccionado: ProviderCupos | null = null;

  todasLasFacturasPorAprobar: FacturaDeuda[] = [];
  todasLasAutorizacionesHistorial: AutorizaPagoCab[] = [];
  facturasPorAprobar: FacturaDeuda[] = [];
  historialAutorizaciones: AutorizaPagoCab[] = [];

  // Vista activa: 'por_aprobar' | 'seleccionadas'
  vistaPrincipal: 'por_aprobar' | 'seleccionadas' = 'por_aprobar';

  // Lista global de facturas seleccionadas (multiproveedor)
  facturasSeleccionadas: FacturaDeuda[] = [];
  filtroSeleccionadas: string = '';

  // Paginación para cada sección
  paginaActualPorAprobar: number = 1;
  itemsPorPaginaPorAprobar: number = 10;
  paginaActualHistorial: number = 1;
  itemsPorPaginaHistorial: number = 10;
  paginaActualSeleccionadas: number = 1;
  itemsPorPaginaSeleccionadas: number = 10;

  constructor(private apiService: ApiService, private pdfService: PdfService) {}

  ngOnInit(): void {
    this.fechaCorte = this.formatDate(new Date());
    this.cargarEmpresas();
  }

  ngAfterViewInit(): void {
    if (this.historialModal?.nativeElement) {
      this.historialModalInstance = new bootstrap.Modal(this.historialModal.nativeElement);
      this.historialModal.nativeElement.addEventListener('hidden.bs.modal', () => {
        this.vistaHistorial = 'lista';
        this.autorizacionSeleccionada = null;
        this.detallesAutorizacion = [];
      });
    }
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

  cargarProveedores(mantenerSeleccion: boolean = false): void {
    if (!this.empresaSeleccionada) return;
    const provPrevioCodigo = this.proveedorSeleccionado?.codigo;
    this.apiService.getTipoPagoCuposProv(this.empresaSeleccionada, undefined, this.fechaCorte).subscribe({
      next: (data: ProviderCupos[]) => {
        this.todosLosProveedores = (data || []).filter(p => Number(p.valor) > 0);
        this.aplicarFiltrosProveedores();
        this.cargarHistorial();
        
        if (mantenerSeleccion && provPrevioCodigo) {
          const encontrado = this.proveedoresFiltrados.find(p => p.codigo === provPrevioCodigo);
          if (encontrado) {
            this.seleccionarProveedor(encontrado);
            return;
          }
        }

        // Si hay proveedores, seleccionar el primero por defecto
        if (this.proveedoresFiltrados.length > 0) {
          this.seleccionarProveedor(this.proveedoresFiltrados[0]);
        } else {
          this.proveedorSeleccionado = null;
          this.todasLasFacturasPorAprobar = [];
          this.todasLasAutorizacionesHistorial = [];
          this.facturasPorAprobar = [];
          this.historialAutorizaciones = [];
        }
      },
      error: (err) => {
        console.error('Error al cargar proveedores', err);
        this.todosLosProveedores = [];
        this.proveedoresFiltrados = [];
        this.proveedorSeleccionado = null;
        this.todasLasFacturasPorAprobar = [];
        this.todasLasAutorizacionesHistorial = [];
        this.facturasPorAprobar = [];
        this.historialAutorizaciones = [];
      }
    });
  }

  seleccionarProveedor(prov: ProviderCupos): void {
    this.proveedorSeleccionado = prov;
    this.cargarFacturas();
  }

  cargarFacturas(): void {
    if (!this.empresaSeleccionada || !this.proveedorSeleccionado) {
      this.todasLasFacturasPorAprobar = [];
      this.todasLasAutorizacionesHistorial = [];
      this.facturasPorAprobar = [];
      this.historialAutorizaciones = [];
      return;
    }

    const currentProv = this.proveedorSeleccionado;

    // Cargar facturas deudas por aprobar usando autPagosAp
    this.apiService.getTipoPagoAutPagosAp(
      this.empresaSeleccionada, 
      this.fechaCorte,  
      currentProv.codigo
    ).subscribe({
      next: (data: FacturaDeuda[]) => {
        this.todasLasFacturasPorAprobar = (data || []).map(f => {
          const cod = f.codigo || currentProv.codigo;
          // Verificar si esta factura ya está en la lista de seleccionadas
          const sel = this.facturasSeleccionadas.find(s => this.esMismaFactura(s, f, cod));

          return {
            ...f,
            codigo: cod,
            nombre_proveedor: currentProv.nombre,
            saldo: Number(f.saldo) || 0,
            neto: Number(f.neto) || 0,
            selectedAB: sel ? sel.selectedAB : false,
            selectedCA: sel ? sel.selectedCA : false,
            valor: sel ? sel.valor : (Number(f.neto) || 0)
          };
        });
        this.aplicarFiltrosFacturas();
      },
      error: (err) => {
        console.error('Error al cargar autorizaciones de pagos por aprobar', err);
        this.todasLasFacturasPorAprobar = [];
        this.facturasPorAprobar = [];
      }
    });
  }

  onCheckboxChange(factura: FacturaDeuda, tipo: 'AB' | 'CA'): void {
    if (tipo === 'CA') {
      if (factura.selectedCA) {
        factura.selectedAB = false;
        // Si selecciona Cancelar (CA), toma el valor de S. Neto
        factura.valor = Number(factura.neto) || 0;
      } else {
        // Al desmarcar, vuelve al neto
        factura.valor = Number(factura.neto) || 0;
      }
    } else if (tipo === 'AB') {
      if (factura.selectedAB) {
        factura.selectedCA = false;
        // Si selecciona Abonar (AB), permitimos ingresar la cantidad para disminuir la deuda
        factura.valor = 0;
      } else {
        // Al desmarcar, vuelve al neto
        factura.valor = Number(factura.neto) || 0;
      }
    }

    this.sincronizarSeleccion(factura);
  }

  private esMismaFactura(a: FacturaDeuda, b: FacturaDeuda, codigoB?: string): boolean {
    const cuotaA = a.cuota ?? '';
    const cuotaB = b.cuota ?? '';

    if (a.id_fila && b.id_fila) {
      return a.id_fila === b.id_fila && String(cuotaA) === String(cuotaB);
    }

    const codA = a.codigo || '';
    const codB = codigoB ?? b.codigo ?? '';
    return a.documento === b.documento &&
      codA === codB &&
      a.tipo === b.tipo &&
      String(cuotaA) === String(cuotaB);
  }

  sincronizarSeleccion(factura: FacturaDeuda): void {
    const provNombre = factura.nombre_proveedor || this.proveedorSeleccionado?.nombre || '';
    const provCodigo = factura.codigo || this.proveedorSeleccionado?.codigo || '';
    factura.nombre_proveedor = provNombre;
    factura.codigo = provCodigo;

    const index = this.facturasSeleccionadas.findIndex(s => this.esMismaFactura(s, factura));

    if (factura.selectedAB || factura.selectedCA) {
      if (index >= 0) {
        if (this.facturasSeleccionadas[index] !== factura) {
          Object.assign(this.facturasSeleccionadas[index], factura);
        }
      } else {
        this.facturasSeleccionadas.push({ ...factura });
      }
    } else {
      if (index >= 0) {
        this.facturasSeleccionadas.splice(index, 1);
      }
    }

    // Sincronizar en la tabla de facturas activas si está cargada
    const itemEnTabla = this.todasLasFacturasPorAprobar.find(f => this.esMismaFactura(f, factura));
    if (itemEnTabla && itemEnTabla !== factura) {
      itemEnTabla.selectedAB = factura.selectedAB;
      itemEnTabla.selectedCA = factura.selectedCA;
      itemEnTabla.valor = factura.valor;
    }
  }

  onValorAbonoChange(factura: FacturaDeuda): void {
    if (factura.valor !== undefined && factura.valor !== null) {
      const maxPermitido = Number(factura.neto) > 0 ? Number(factura.neto) : (Number(factura.saldo) || 0);
      if (factura.valor > maxPermitido) {
        factura.valor = maxPermitido;
      } else if (factura.valor < 0) {
        factura.valor = 0;
      }
    }
    this.sincronizarSeleccion(factura);
  }

  deseleccionarFactura(factura: FacturaDeuda): void {
    factura.selectedAB = false;
    factura.selectedCA = false;
    factura.valor = Number(factura.neto) || 0;
    this.sincronizarSeleccion(factura);
  }

  limpiarTodasSeleccionadas(): void {
    if (this.facturasSeleccionadas.length === 0) return;

    const cantidad = this.facturasSeleccionadas.length;
    const totalMonto = this.calcularTotalSeleccionadas().toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

    Swal.fire({
      title: '¿Limpiar selección?',
      html: `
        <div class="text-start mt-2" style="font-size: 0.95rem; color: #374151;">
          <p class="mb-3 text-secondary">¿Está seguro de que desea desmarcar todos los documentos seleccionados?</p>
          <div class="p-3 bg-light rounded-3 border" style="border-color: #e5e7eb !important;">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="text-muted small fw-medium">Documentos seleccionados:</span>
              <span class="badge bg-warning text-dark px-2 py-1 fs-6">${cantidad}</span>
            </div>
            <div class="d-flex justify-content-between align-items-center pt-2 border-top">
              <span class="text-muted small fw-medium">Total acumulado:</span>
              <span class="fw-bold text-success fs-5">$${totalMonto}</span>
            </div>
          </div>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      confirmButtonText: '<i class="bi bi-trash3 me-1"></i> Sí, limpiar selección',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
      focusCancel: true
    }).then((result) => {
      if (!result.isConfirmed) return;

      this.facturasSeleccionadas = [];
      this.paginaActualSeleccionadas = 1;
      this.todasLasFacturasPorAprobar.forEach(f => {
        f.selectedAB = false;
        f.selectedCA = false;
        f.valor = Number(f.neto) || 0;
      });

      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: 'Selección limpiada',
        html: `Se desmarcaron <strong>${cantidad}</strong> documento(s).`,
        showConfirmButton: false,
        timer: 3000,
        timerProgressBar: true
      });
    });
  }

  get facturasSeleccionadasFiltradas(): FacturaDeuda[] {
    const query = this.filtroSeleccionadas ? this.filtroSeleccionadas.toLowerCase().trim() : '';
    if (!query) return this.facturasSeleccionadas;
    return this.facturasSeleccionadas.filter(f =>
      (f.codigo && String(f.codigo).toLowerCase().includes(query)) ||
      (f.nombre_proveedor && String(f.nombre_proveedor).toLowerCase().includes(query)) ||
      (f.documento && String(f.documento).toLowerCase().includes(query)) ||
      (f.concepto && String(f.concepto).toLowerCase().includes(query)) ||
      (f.tipo && String(f.tipo).toLowerCase().includes(query))
    );
  }

  contarSeleccionadas(): number {
    return this.facturasSeleccionadas.length;
  }

  calcularTotalSeleccionadas(): number {
    return this.facturasSeleccionadas.reduce((total, f) => total + (Number(f.valor) || 0), 0);
  }

  trackByFactura(index: number, factura: FacturaDeuda): any {
    return factura.id_fila
      ? `${factura.id_fila}_${factura.cuota ?? ''}`
      : `${factura.codigo}_${factura.documento}_${factura.tipo}_${factura.cuota ?? index}`;
  }

  generarAutorizacion(): void {
    const seleccionadas = this.facturasSeleccionadas;
    if (seleccionadas.length === 0) {
      alert('Debe seleccionar al menos una factura marcando la casilla AB o CA.');
      return;
    }

    // Validar que todas las facturas seleccionadas tengan un valor mayor a 0
    const facturaConValorCero = seleccionadas.find(f => !f.valor || Number(f.valor) <= 0);
    if (facturaConValorCero) {
      alert(`La factura ${facturaConValorCero.documento} tiene un valor de $0.00. Ingrese el monto a abonar o marque Cancelar (CA).`);
      return;
    }

    if (!this.empresaSeleccionada) {
      alert('Seleccione una empresa.');
      return;
    }

    const payload = {
      empresa_id: this.empresaSeleccionada,
      id_empresa: this.empresaSeleccionada,
      id_cia: seleccionadas[0]?.id_cia || this.empresaSeleccionada,
      codigo: seleccionadas[0]?.codigo || this.proveedorSeleccionado?.codigo || '',
      fechaCorte: this.fechaCorte,
      cuenta: this.cuentaAutorizacion || '',
      Estado: 'C',
      Fecha_Registro: this.formatDate(new Date()) + ' 00:00:00',
      detalles: seleccionadas.map(f => ({
        id_fila: f.id_fila,
        id_cia: f.id_cia || this.empresaSeleccionada,
        codigo: f.codigo || this.proveedorSeleccionado?.codigo,
        tipo: f.tipo,
        documento: f.documento,
        concepto: f.concepto,
        cuota: f.cuota || 1,
        emision: f.emision,
        vencimiento: f.vencimiento,
        dias_vencidos: f.dias_vencidos || 0,
        AB: f.selectedAB ? 1 : 0,
        CA: f.selectedCA ? 1 : 0,
        neto: Number(f.neto) || 0,
        saldo: Number(f.saldo) || 0,
        valor: Number(f.valor) || 0,
        estado: ''
      }))
    };

    this.generandoAutorizacion = true;
    this.mensajeExito = '';
    this.mensajeError = '';

    this.apiService.insertaTipoPagoAutPago(payload).subscribe({
      next: (res: any) => {
        this.generandoAutorizacion = false;
        this.mensajeExito = res.message || `Autorización #${res.numero} generada exitosamente.`;
        setTimeout(() => this.mensajeExito = '', 7000);
        this.facturasSeleccionadas = [];
        this.vistaPrincipal = 'por_aprobar';
        this.paginaActualPorAprobar = 1;
        // Recargar deudas pendientes y cupos del proveedor
        this.cargarFacturas();
        this.cargarProveedores(true);
      },
      error: (err: any) => {
        this.generandoAutorizacion = false;
        console.error('Error al generar autorización de pago', err);
        this.mensajeError = err.error?.error || 'Ocurrió un error al generar la autorización de pago.';
        setTimeout(() => this.mensajeError = '', 7000);
      }
    });
  }

  aplicarFiltrosProveedores(): void {
    const query = this.filtroProveedor ? this.filtroProveedor.toLowerCase().trim() : '';
    const base = this.todosLosProveedores.filter(p => Number(p.valor) > 0);
    if (!query) {
      this.proveedoresFiltrados = base;
    } else {
      this.proveedoresFiltrados = base.filter(p => 
        (p.codigo && String(p.codigo).toLowerCase().includes(query)) ||
        (p.nombre && String(p.nombre).toLowerCase().includes(query))
      );
    }
  }

  aplicarFiltrosFacturas(): void {
    const query = this.filtroNumero ? this.filtroNumero.toLowerCase().trim() : '';
    
    // Filtrar facturas por aprobar
    let porAprobar = [...this.todasLasFacturasPorAprobar];
    if (query) {
      porAprobar = porAprobar.filter(f => 
        (f.numero && String(f.numero).toLowerCase().includes(query)) ||
        (f.documento && String(f.documento).toLowerCase().includes(query)) ||
        (f.tipo && String(f.tipo).toLowerCase().includes(query)) ||
        (f.motivo && String(f.motivo).toLowerCase().includes(query)) ||
        (f.concepto && String(f.concepto).toLowerCase().includes(query))
      );
    }
    this.facturasPorAprobar = porAprobar;
    this.paginaActualPorAprobar = 1;
  }

  abrirModalHistorial(): void {
    this.vistaHistorial = 'lista';
    this.filtroHistorial = '';
    this.cargarHistorial();
    if (this.historialModalInstance) {
      this.historialModalInstance.show();
    }
  }

  cargarHistorial(): void {
    if (!this.empresaSeleccionada) return;
    this.cargandoHistorial = true;
    this.apiService.getTipoPagoAutPagosHist(
      this.empresaSeleccionada, 
      this.fechaCorte
    ).subscribe({
      next: (data: AutorizaPagoCab[]) => {
        this.todasLasAutorizacionesHistorial = data || [];
        this.aplicarFiltrosHistorial();
        this.cargandoHistorial = false;
      },
      error: (err) => {
        console.error('Error al cargar historial de autorizaciones', err);
        this.todasLasAutorizacionesHistorial = [];
        this.historialAutorizaciones = [];
        this.cargandoHistorial = false;
      }
    });
  }

  obtenerTextoEstado(estado: string | number | undefined | null): string {
    if (!estado) return '-';
    const est = String(estado).trim().toUpperCase();
    if (est === 'A' || est === 'ANULADO') return 'ANULADO';
    if (est === 'P' || est === 'PROCESADO') return 'PROCESADO';
    if (est === 'C' || est === 'POR CANCELAR') return 'POR CANCELAR';
    return est;
  }

  obtenerClaseBadgeEstado(estado: string | number | undefined | null): string {
    if (!estado) return 'bg-secondary';
    const est = String(estado).trim().toUpperCase();
    if (est === 'A' || est === 'ANULADO') return 'bg-danger';
    if (est === 'P' || est === 'PROCESADO') return 'bg-success';
    if (est === 'C' || est === 'POR CANCELAR') return 'bg-warning text-black';
    return 'bg-secondary';
  }

  aplicarFiltrosHistorial(): void {
    const query = this.filtroHistorial ? this.filtroHistorial.toLowerCase().trim() : '';
    let historial = [...this.todasLasAutorizacionesHistorial];
    if (query) {
      historial = historial.filter(h => 
        (h.numero && String(h.numero).toLowerCase().includes(query)) ||
        (h.cuenta && String(h.cuenta).toLowerCase().includes(query)) ||
        (h.estado && String(h.estado).toLowerCase().includes(query)) ||
        (this.obtenerTextoEstado(h.estado).toLowerCase().includes(query)) ||
        (h.fechacorte && String(h.fechacorte).toLowerCase().includes(query))
      );
    }
    historial.sort((a, b) => Number(b.numero || 0) - Number(a.numero || 0));
    this.historialAutorizaciones = historial;
    this.paginaActualHistorial = 1;
  }

  filtroDetalles: string = '';

  get detallesAutorizacionFiltrados(): AutorizaPagoDet[] {
    const query = this.filtroDetalles ? this.filtroDetalles.toLowerCase().trim() : '';
    if (!query) return this.detallesAutorizacion;
    return this.detallesAutorizacion.filter(d =>
      (d.codigo && String(d.codigo).toLowerCase().includes(query)) ||
      (d.nombre && String(d.nombre).toLowerCase().includes(query)) ||
      (d.documento && String(d.documento).toLowerCase().includes(query)) ||
      (d.concepto && String(d.concepto).toLowerCase().includes(query)) ||
      (d.tipo && String(d.tipo).toLowerCase().includes(query))
    );
  }

  verDetallesHistorial(cabecera: AutorizaPagoCab): void {
    this.cancelarEdicionDetalle();
    this.autorizacionSeleccionada = cabecera;
    this.vistaHistorial = 'detalles';
    this.modoDetalles = 'ver';
    this.filtroDetalles = '';
    this.detallesAutorizacion = [];
    this.cargandoDetalles = true;
    this.mensajeDetalleExito = '';
    this.mensajeDetalleError = '';

    this.apiService.getTipoPagoAutPagosDetalles(
      this.empresaSeleccionada, 
      cabecera.numero
    ).subscribe({
      next: (data: AutorizaPagoDet[]) => {
        this.detallesAutorizacion = data || [];
        this.cargandoDetalles = false;
      },
      error: (err) => {
        console.error('Error al cargar detalles de autorización', err);
        this.detallesAutorizacion = [];
        this.cargandoDetalles = false;
      }
    });
  }

  eliminarAutorizacion(item: AutorizaPagoCab): void {
    if (!item || !item.numero || !this.empresaSeleccionada) return;

    if (item.estado !== 'C') {
      Swal.fire({
        icon: 'warning',
        title: 'Acción no permitida',
        text: item.estado === 'A' 
          ? `La autorización #${item.numero} ya se encuentra anulada.` 
          : `Solo se pueden eliminar autorizaciones en estado Por Cancelar (C).`
      });
      return;
    }

    const numAut = item.numero;
    const totalMonto = Number(item.total || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const fechaCorteFmt = item.fechacorte ? item.fechacorte.substring(0, 10).split('-').reverse().join('/') : '-';
    const cuentaFmt = item.cuenta || '-';

    Swal.fire({
      title: '¿Eliminar Autorización de Pago?',
      html: `
        <div class="text-start mt-2" style="font-size: 0.95rem; color: #374151;">
          <p class="mb-3 text-secondary">¿Está seguro de que desea anular esta autorización por completo?</p>
          <div class="p-3 mb-3 bg-light rounded-3 border" style="border-color: #e5e7eb !important;">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="text-muted small fw-medium">Nro. Autorización:</span>
              <span class="badge bg-primary font-monospace px-2 py-1 fs-6">#${numAut}</span>
            </div>
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="text-muted small fw-medium">Fecha Corte:</span>
              <span class="fw-semibold text-dark">${fechaCorteFmt}</span>
            </div>
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="text-muted small fw-medium">Cuenta:</span>
              <span class="fw-semibold text-dark text-truncate ms-2" style="max-width: 220px;" title="${cuentaFmt}">${cuentaFmt}</span>
            </div>
            <div class="d-flex justify-content-between align-items-center pt-2 border-top">
              <span class="text-muted small fw-medium">Total a Restituir a Deudas:</span>
              <span class="fw-bold text-success fs-5">$${totalMonto}</span>
            </div>
          </div>
          <div class="p-2 px-3 rounded-2 bg-danger-subtle text-danger-emphasis small d-flex align-items-center gap-2">
            <i class="bi bi-exclamation-triangle-fill text-danger fs-5"></i>
            <span>La autorización y todos sus detalles pasarán a estado <strong>Anulado (A)</strong> y los montos volverán al saldo de las deudas en cuentas por pagar.</span>
          </div>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      confirmButtonText: '<i class="bi bi-trash3 me-1"></i> Sí, anular autorización',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
      focusCancel: true
    }).then((result) => {
      if (!result.isConfirmed) return;

      this.eliminandoAutorizacionId = item.id_fila || item.numero;

      this.apiService.eliminarTipoPagoAutPago(item.numero, this.empresaSeleccionada, item.id_fila).subscribe({
        next: (res: any) => {
          this.eliminandoAutorizacionId = null;

          // Si el modal de detalles estaba abierto con esta autorización, cerrarlo
          if (this.autorizacionSeleccionada && this.autorizacionSeleccionada.numero === item.numero) {
            this.cerrarModalHistorial();
          }

          // Recargar proveedores, deudas/facturas e historial
          this.cargarProveedores(true);

          Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'success',
            title: 'Autorización Anulada',
            html: `Autorización <strong>#${numAut}</strong> anulada. Saldo de <strong>$${totalMonto}</strong> restituido a las deudas.`,
            showConfirmButton: false,
            timer: 4500,
            timerProgressBar: true
          });
        },
        error: (err: any) => {
          this.eliminandoAutorizacionId = null;
          console.error('Error al anular autorización de pago', err);
          const errorMsg = err.error?.error || 'Error al anular la autorización.';
          Swal.fire({
            icon: 'error',
            title: 'Error al anular',
            text: errorMsg
          });
        }
      });
    });
  }

  calcularTotalDetallesAutorizacion(): number {
    if (!this.detallesAutorizacion || this.detallesAutorizacion.length === 0) {
      return Number(this.autorizacionSeleccionada?.total) || 0;
    }
    return this.detallesAutorizacion.reduce((total, det) => total + (Number(det.valor) || 0), 0);
  }

  calcularTotalSaldoNetoDetalles(): number {
    if (!this.detallesAutorizacion || this.detallesAutorizacion.length === 0) {
      return 0;
    }
    return this.detallesAutorizacion.reduce((total, det) => total + (Number(det.SaldoNeto) || 0), 0);
  }

  iniciarEdicionDetalle(det: AutorizaPagoDet): void {
    const saldoNetoVal = Number(det.SaldoNeto) || Number(det.neto) || Number(det.saldo) || Number(det.valor) || 0;
    this.editandoDetalleId = det.id_fila;
    const esCA = Number(det.CA) === 1;
    const esAB = Number(det.AB) === 1 || !esCA;
    this.detalleEnEdicion = {
      id_fila: det.id_fila,
      AB: esCA ? false : esAB,
      CA: esCA,
      valor: esCA ? saldoNetoVal : (Number(det.valor) || 0),
      neto: saldoNetoVal
    };
    this.mensajeDetalleExito = '';
    this.mensajeDetalleError = '';
  }

  cancelarEdicionDetalle(): void {
    this.editandoDetalleId = null;
    this.detalleEnEdicion = null;
    this.mensajeDetalleError = '';
  }

  onDetalleCheckboxChange(tipo: 'AB' | 'CA'): void {
    if (!this.detalleEnEdicion) return;

    if (tipo === 'CA') {
      if (this.detalleEnEdicion.CA) {
        this.detalleEnEdicion.AB = false;
        // Al marcar Cancelar (CA), se bloquea y se fija al saldo neto completo
        if (this.detalleEnEdicion.neto > 0) {
          this.detalleEnEdicion.valor = this.detalleEnEdicion.neto;
        }
      } else {
        // Si desmarca CA, pasa a Abonar (AB) para permitir editar un valor menor
        this.detalleEnEdicion.AB = true;
      }
    } else if (tipo === 'AB') {
      if (this.detalleEnEdicion.AB) {
        this.detalleEnEdicion.CA = false;
        // Si pasa a Abonar y el valor supera el neto, ajustarlo al neto
        if (this.detalleEnEdicion.neto > 0 && this.detalleEnEdicion.valor > this.detalleEnEdicion.neto) {
          this.detalleEnEdicion.valor = this.detalleEnEdicion.neto;
        }
      } else {
        // Si desmarca AB, pasa a Cancelar (CA) y toma el total
        this.detalleEnEdicion.CA = true;
        if (this.detalleEnEdicion.neto > 0) {
          this.detalleEnEdicion.valor = this.detalleEnEdicion.neto;
        }
      }
    }
  }

  onValorAbonoDetalleChange(): void {
    if (!this.detalleEnEdicion) return;
    if (this.detalleEnEdicion.valor !== undefined && this.detalleEnEdicion.valor !== null) {
      const maxPermitido = Number(this.detalleEnEdicion.neto) || 0;
      if (maxPermitido > 0 && this.detalleEnEdicion.valor > maxPermitido) {
        this.detalleEnEdicion.valor = maxPermitido;
      } else if (this.detalleEnEdicion.valor < 0) {
        this.detalleEnEdicion.valor = 0;
      }
    }
  }

  guardarEdicionDetalle(detOriginal: AutorizaPagoDet): void {
    if (!this.detalleEnEdicion || !this.empresaSeleccionada) return;

    // Si está marcado Cancelar (CA), el valor siempre es el total de la deuda (saldo neto)
    if (this.detalleEnEdicion.CA) {
      if (this.detalleEnEdicion.neto > 0) {
        this.detalleEnEdicion.valor = this.detalleEnEdicion.neto;
      }
    }

    const valorNum = Number(this.detalleEnEdicion.valor);
    if (isNaN(valorNum) || valorNum <= 0) {
      this.mensajeDetalleError = 'El valor debe ser mayor a 0.';
      return;
    }

    if (this.detalleEnEdicion.AB) {
      if (this.detalleEnEdicion.neto > 0 && valorNum > this.detalleEnEdicion.neto) {
        this.mensajeDetalleError = `El valor a abonar no puede ser mayor al saldo neto ($${this.detalleEnEdicion.neto}).`;
        return;
      }
    }

    if (!this.detalleEnEdicion.AB && !this.detalleEnEdicion.CA) {
      this.mensajeDetalleError = 'Debe seleccionar al menos una opción (AB o CA).';
      return;
    }

    this.guardandoDetalle = true;
    this.mensajeDetalleExito = '';
    this.mensajeDetalleError = '';

    const payload = {
      empresa_id: this.empresaSeleccionada,
      AB: this.detalleEnEdicion.AB ? 1 : 0,
      CA: this.detalleEnEdicion.CA ? 1 : 0,
      valor: valorNum
    };

    this.apiService.actualizarTipoPagoAutPagoDetalle(this.detalleEnEdicion.id_fila, payload).subscribe({
      next: (res: any) => {
        this.guardandoDetalle = false;
        detOriginal.AB = payload.AB;
        detOriginal.CA = payload.CA;
        detOriginal.valor = payload.valor;

        if (this.autorizacionSeleccionada) {
          const nuevoTotal = this.detallesAutorizacion.reduce(
            (acc, d) => acc + (Number(d.valor) || 0), 0
          );
          this.autorizacionSeleccionada.total = nuevoTotal;
          const cabEnLista = this.historialAutorizaciones?.find(c => c.numero === this.autorizacionSeleccionada?.numero);
          if (cabEnLista) {
            cabEnLista.total = nuevoTotal;
          }
          const cabEnTodas = this.todasLasAutorizacionesHistorial?.find(c => c.numero === this.autorizacionSeleccionada?.numero);
          if (cabEnTodas) {
            cabEnTodas.total = nuevoTotal;
          }
        }

        // Recargar proveedores, cupos y documentos por aprobar
        this.cargarProveedores(true);
        this.cargarFacturas();

        this.editandoDetalleId = null;
        this.detalleEnEdicion = null;
        this.mensajeDetalleExito = res.message || 'Registro actualizado exitosamente.';
        setTimeout(() => this.mensajeDetalleExito = '', 5000);
      },
      error: (err: any) => {
        this.guardandoDetalle = false;
        console.error('Error al actualizar detalle de autorización', err);
        this.mensajeDetalleError = err.error?.error || 'Error al actualizar el registro.';
      }
    });
  }

  puedeEditarDetalle(det: AutorizaPagoDet): boolean {
    if (!det) return false;
    const est = (det.estado || '').trim();
    return est === '';
  }

  puedeAgregarDetalles(): boolean {
    if (!this.autorizacionSeleccionada) return false;
    const est = String(this.autorizacionSeleccionada.estado || '').trim().toUpperCase();
    return est === 'C' || est === 'POR CANCELAR';
  }

  eliminarDetalle(det: AutorizaPagoDet): void {
    if (!det || !det.id_fila || !this.empresaSeleccionada) return;

    const doc = det.documento || 'este registro';
    const monto = Number(det.valor || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const nombreProv = det.nombre || det.codigo || 'Proveedor';

    Swal.fire({
      title: '¿Eliminar Detalle de Autorización?',
      html: `
        <div class="text-start mt-2" style="font-size: 0.95rem; color: #374151;">
          <p class="mb-3 text-secondary">¿Está seguro de que desea eliminar este registro de la autorización de pago?</p>
          <div class="p-3 mb-3 bg-light rounded-3 border" style="border-color: #e5e7eb !important;">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="text-muted small fw-medium">Documento:</span>
              <span class="badge bg-secondary-subtle text-secondary-emphasis font-monospace px-2 py-1 fs-6">${doc}</span>
            </div>
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="text-muted small fw-medium">Proveedor:</span>
              <span class="fw-semibold text-dark text-truncate ms-2" style="max-width: 220px;" title="${nombreProv}">${nombreProv}</span>
            </div>
            <div class="d-flex justify-content-between align-items-center pt-2 border-top">
              <span class="text-muted small fw-medium">Valor a restituir:</span>
              <span class="fw-bold text-success fs-5">$${monto}</span>
            </div>
          </div>
          <div class="p-2 px-3 rounded-2 bg-warning-subtle text-warning-emphasis small d-flex align-items-center gap-2">
            <i class="bi bi-info-circle-fill text-warning fs-5"></i>
            <span>El detalle cambiará a estado <strong>Anulado (A)</strong> y el valor volverá al saldo de la deuda pendiente.</span>
          </div>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      confirmButtonText: '<i class="bi bi-trash3 me-1"></i> Sí, eliminar',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
      focusCancel: true
    }).then((result) => {
      if (!result.isConfirmed) return;

      this.eliminandoDetalleId = det.id_fila;
      this.mensajeDetalleExito = '';
      this.mensajeDetalleError = '';

      this.apiService.eliminarTipoPagoAutPagoDetalle(det.id_fila, this.empresaSeleccionada).subscribe({
        next: (res: any) => {
          this.eliminandoDetalleId = null;
          this.mensajeDetalleExito = res.message || `Registro ${doc} eliminado correctamente y saldo de $${monto} restituido a la deuda.`;
          setTimeout(() => this.mensajeDetalleExito = '', 6000);

          // Remover inmediatamente de la lista local de detalles para que ya no se muestre
          this.detallesAutorizacion = this.detallesAutorizacion.filter(d => d.id_fila !== det.id_fila);

          // Actualizar total en la cabecera seleccionada
          if (this.autorizacionSeleccionada) {
            const nuevoTotal = this.detallesAutorizacion.reduce((sum, d) => sum + (Number(d.valor) || 0), 0);
            this.autorizacionSeleccionada.total = nuevoTotal;

            // Sincronizar detalles desde el backend
            this.apiService.getTipoPagoAutPagosDetalles(this.empresaSeleccionada, this.autorizacionSeleccionada.numero).subscribe({
              next: (data: AutorizaPagoDet[]) => {
                this.detallesAutorizacion = data || [];
              }
            });
          }

          // Recargar proveedores, deudas e historial para actualizar los saldos en pantalla
          this.cargarProveedores(true);

          // Toast estilizado de éxito
          Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'success',
            title: 'Detalle eliminado',
            html: `Documento <strong>${doc}</strong> eliminado. Saldo de <strong>$${monto}</strong> restituido a deuda.`,
            showConfirmButton: false,
            timer: 4000,
            timerProgressBar: true
          });
        },
        error: (err: any) => {
          this.eliminandoDetalleId = null;
          console.error('Error al eliminar detalle de autorización', err);
          const errorMsg = err.error?.error || 'Error al eliminar el registro.';
          this.mensajeDetalleError = errorMsg;

          Swal.fire({
            icon: 'error',
            title: 'Error al eliminar',
            text: errorMsg
          });
        }
      });
    });
  }

  get proveedoresFiltradosParaAgregar(): ProviderCupos[] {
    const base = this.todosLosProveedores.filter(p => Number(p.valor) > 0);
    const query = this.filtroProveedorParaAgregar ? this.filtroProveedorParaAgregar.toLowerCase().trim() : '';
    if (!query) return base;
    return base.filter(p =>
      (p.codigo && String(p.codigo).toLowerCase().includes(query)) ||
      (p.nombre && String(p.nombre).toLowerCase().includes(query))
    );
  }

  get proveedorParaAgregarSeleccionado(): ProviderCupos | undefined {
    return this.todosLosProveedores.find(p => p.codigo === this.proveedorParaAgregar);
  }

  seleccionarProveedorParaAgregar(prov: ProviderCupos): void {
    if (this.proveedorParaAgregar === prov.codigo) return;
    this.proveedorParaAgregar = prov.codigo;
    this.facturasParaAgregarSeleccionadas = [];
    this.filtroPendientesParaAgregar = '';
    this.mensajeDetalleError = '';
    this.cargarFacturasParaAgregar();
  }

  abrirAgregarRegistros(): void {
    if (!this.puedeAgregarDetalles()) return;
    this.cancelarEdicionDetalle();
    this.modoDetalles = 'agregar';
    this.facturasParaAgregarSeleccionadas = [];
    this.filtroPendientesParaAgregar = '';
    this.filtroProveedorParaAgregar = '';
    this.proveedorParaAgregar = this.proveedorSeleccionado?.codigo || (this.todosLosProveedores[0]?.codigo ?? '');
    this.cargarFacturasParaAgregar();
  }

  onProveedorParaAgregarChange(): void {
    this.facturasParaAgregarSeleccionadas = [];
    this.filtroPendientesParaAgregar = '';
    this.mensajeDetalleError = '';
    this.cargarFacturasParaAgregar();
  }

  volverDeAgregarRegistros(): void {
    this.modoDetalles = 'ver';
    this.facturasParaAgregarSeleccionadas = [];
    this.facturasPendientesParaAgregar = [];
    this.filtroPendientesParaAgregar = '';
    this.filtroProveedorParaAgregar = '';
    this.mensajeDetalleError = '';
  }

  cargarFacturasParaAgregar(): void {
    if (!this.empresaSeleccionada || !this.proveedorParaAgregar) {
      this.facturasPendientesParaAgregar = [];
      return;
    }

    this.cargandoPendientesParaAgregar = true;
    const rawFecha = this.autorizacionSeleccionada?.fechacorte || this.fechaCorte;
    const fecha = String(rawFecha || '').trim().substring(0, 10);

    this.apiService.getTipoPagoAutPagosAp(this.empresaSeleccionada, fecha, this.proveedorParaAgregar).subscribe({
      next: (data: FacturaDeuda[]) => {
        const provActual = this.todosLosProveedores.find(p => p.codigo === this.proveedorParaAgregar);
        const provNombre = provActual ? provActual.nombre : '';

        // Filtrar las facturas que ya están en los detalles de esta autorización
        const existentesKeys = new Set(
          this.detallesAutorizacion.map(d => `${d.codigo}_${d.tipo}_${d.documento}_${d.cuota || 1}`.toLowerCase())
        );

        this.facturasPendientesParaAgregar = (data || [])
          .filter(f => !existentesKeys.has(`${f.codigo || this.proveedorParaAgregar}_${f.tipo}_${f.documento}_${f.cuota || 1}`.toLowerCase()))
          .map(f => {
            const cod = f.codigo || this.proveedorParaAgregar;
            const sel = this.facturasParaAgregarSeleccionadas.find(s => this.esMismaFactura(s, f, cod));

            return {
              ...f,
              codigo: cod,
              nombre_proveedor: provNombre,
              saldo: Number(f.saldo) || 0,
              neto: Number(f.neto) || 0,
              selectedAB: sel ? sel.selectedAB : false,
              selectedCA: sel ? sel.selectedCA : false,
              valor: sel ? sel.valor : (Number(f.neto) || 0)
            };
          });

        this.cargandoPendientesParaAgregar = false;
      },
      error: (err) => {
        console.error('Error al cargar facturas pendientes para agregar', err);
        this.facturasPendientesParaAgregar = [];
        this.cargandoPendientesParaAgregar = false;
      }
    });
  }

  onCheckboxChangeAgregar(factura: FacturaDeuda, tipo: 'AB' | 'CA'): void {
    if (tipo === 'CA') {
      if (factura.selectedCA) {
        factura.selectedAB = false;
        factura.valor = Number(factura.neto) || 0;
      } else {
        factura.valor = Number(factura.neto) || 0;
      }
    } else if (tipo === 'AB') {
      if (factura.selectedAB) {
        factura.selectedCA = false;
        factura.valor = 0;
      } else {
        factura.valor = Number(factura.neto) || 0;
      }
    }

    this.sincronizarSeleccionAgregar(factura);
  }

  onValorAbonoChangeAgregar(factura: FacturaDeuda): void {
    if (factura.valor !== undefined && factura.valor !== null) {
      const maxPermitido = Number(factura.neto) > 0 ? Number(factura.neto) : (Number(factura.saldo) || 0);
      if (factura.valor > maxPermitido) {
        factura.valor = maxPermitido;
      } else if (factura.valor < 0) {
        factura.valor = 0;
      }
    }
    this.sincronizarSeleccionAgregar(factura);
  }

  sincronizarSeleccionAgregar(factura: FacturaDeuda): void {
    const provActual = this.todosLosProveedores.find(p => p.codigo === this.proveedorParaAgregar);
    factura.codigo = factura.codigo || this.proveedorParaAgregar;
    factura.nombre_proveedor = factura.nombre_proveedor || provActual?.nombre || '';

    const index = this.facturasParaAgregarSeleccionadas.findIndex(s => this.esMismaFactura(s, factura));

    if (factura.selectedAB || factura.selectedCA) {
      if (index >= 0) {
        if (this.facturasParaAgregarSeleccionadas[index] !== factura) {
          Object.assign(this.facturasParaAgregarSeleccionadas[index], factura);
        }
      } else {
        this.facturasParaAgregarSeleccionadas.push({ ...factura });
      }
    } else {
      if (index >= 0) {
        this.facturasParaAgregarSeleccionadas.splice(index, 1);
      }
    }
  }

  get facturasPendientesFiltradasParaAgregar(): FacturaDeuda[] {
    const query = this.filtroPendientesParaAgregar ? this.filtroPendientesParaAgregar.toLowerCase().trim() : '';
    if (!query) return this.facturasPendientesParaAgregar;
    return this.facturasPendientesParaAgregar.filter(f =>
      (f.documento && String(f.documento).toLowerCase().includes(query)) ||
      (f.concepto && String(f.concepto).toLowerCase().includes(query)) ||
      (f.tipo && String(f.tipo).toLowerCase().includes(query)) ||
      (f.codigo && String(f.codigo).toLowerCase().includes(query))
    );
  }

  contarSeleccionadasParaAgregar(): number {
    return this.facturasParaAgregarSeleccionadas.length;
  }

  calcularTotalSeleccionadasParaAgregar(): number {
    return this.facturasParaAgregarSeleccionadas.reduce((total, f) => total + (Number(f.valor) || 0), 0);
  }

  guardarNuevosDetalles(): void {
    if (!this.autorizacionSeleccionada || this.facturasParaAgregarSeleccionadas.length === 0) {
      return;
    }

    const facturaConValorCero = this.facturasParaAgregarSeleccionadas.find(f => !f.valor || Number(f.valor) <= 0);
    if (facturaConValorCero) {
      this.mensajeDetalleError = `La factura ${facturaConValorCero.documento} tiene un valor de $0.00. Ingrese el monto a abonar o marque Cancelar (CA).`;
      return;
    }

    this.guardandoNuevosDetalles = true;
    this.mensajeDetalleExito = '';
    this.mensajeDetalleError = '';

    const payload = {
      empresa_id: this.empresaSeleccionada,
      id_empresa: this.empresaSeleccionada,
      id_cia: this.autorizacionSeleccionada?.id_cia || this.empresaSeleccionada,
      numero: this.autorizacionSeleccionada.numero,
      detalles: this.facturasParaAgregarSeleccionadas.map(f => ({
        id_fila: f.id_fila,
        id_cia: f.id_cia || this.autorizacionSeleccionada?.id_cia || this.empresaSeleccionada,
        codigo: f.codigo || this.proveedorParaAgregar,
        tipo: f.tipo,
        documento: f.documento,
        concepto: f.concepto,
        cuota: f.cuota || 1,
        emision: f.emision,
        vencimiento: f.vencimiento,
        dias_vencidos: f.dias_vencidos || 0,
        AB: f.selectedAB ? 1 : 0,
        CA: f.selectedCA ? 1 : 0,
        neto: Number(f.neto) || 0,
        saldo: Number(f.saldo) || 0,
        valor: Number(f.valor) || 0,
        estado: ''
      }))
    };

    this.apiService.agregarTipoPagoDetallesAutPago(payload).subscribe({
      next: (res: any) => {
        this.guardandoNuevosDetalles = false;
        this.mensajeDetalleExito = res.message || 'Registros agregados exitosamente a la autorización.';
        this.facturasParaAgregarSeleccionadas = [];
        this.modoDetalles = 'ver';
        // Recargar los detalles de la autorización actual
        if (this.autorizacionSeleccionada) {
          this.verDetallesHistorial(this.autorizacionSeleccionada);
        }
        // Actualizar datos de la pantalla principal en segundo plano
        this.cargarProveedores(true);
        this.cargarFacturas();
        setTimeout(() => this.mensajeDetalleExito = '', 6000);
      },
      error: (err: any) => {
        this.guardandoNuevosDetalles = false;
        console.error('Error al agregar detalles a la autorización', err);
        this.mensajeDetalleError = err.error?.error || 'Ocurrió un error al agregar los registros.';
      }
    });
  }

  volverAListaHistorial(): void {
    this.cancelarEdicionDetalle();
    this.volverDeAgregarRegistros();
    this.vistaHistorial = 'lista';
    this.autorizacionSeleccionada = null;
    this.detallesAutorizacion = [];
  }

  cerrarModalHistorial(): void {
    if (this.historialModalInstance) {
      this.historialModalInstance.hide();
    }
    this.cancelarEdicionDetalle();
    this.volverDeAgregarRegistros();
    this.autorizacionSeleccionada = null;
    this.detallesAutorizacion = [];
    this.cargarHistorial();
  }

  onEmpresaChange(): void {
    this.proveedorSeleccionado = null;
    this.facturasSeleccionadas = [];
    this.autorizacionSeleccionada = null;
    this.detallesAutorizacion = [];
    this.modoDetalles = 'ver';
    this.filtroDetalles = '';
    this.cargarProveedores();
  }

  onFechaChange(): void {
    this.cargarProveedores(true);
    this.cargarHistorial();
    if (this.proveedorSeleccionado) {
      this.cargarFacturas();
    }
  }

  calcularTotalCupoEmpresa(): number {
    return this.todosLosProveedores.reduce((acc, p) => acc + (Number(p.cupo) || 0), 0);
  }

  calcularTotalPendienteEmpresa(): number {
    return this.todosLosProveedores.reduce((acc, p) => acc + (Number(p.valor) || 0), 0);
  }

  calcularTotalPagoEmpresa(): number {
    return this.todosLosProveedores.reduce((acc, p) => acc + (Number(p.pago) || 0), 0);
  }


  async exportToPDF() {
    if (!this.autorizacionSeleccionada) {
      alert('No hay autorización seleccionada para exportar.');
      return;
    }

    if (!this.detallesAutorizacion || this.detallesAutorizacion.length === 0) {
      alert('No hay detalles de autorización para exportar.');
      return;
    }

    const aut = this.autorizacionSeleccionada;
    const numAut = aut.numero;
    const usuarioCreacion = (aut.Usuario_Registro || '').trim() || 'Desconocido';
    const fechaCreacion = aut.Fecha_Registro ? aut.Fecha_Registro.substring(0, 10).split('-').reverse().join('/') : '-';
    const estadoCabecera = this.obtenerTextoEstado(aut.estado);

    // Obtener info de la empresa seleccionada
    const empresaObj = this.empresas.find((e: any) => e.idEmpresa === this.empresaSeleccionada);
    const empresaNombre = empresaObj?.nombre || '';
    const empresaRuc = empresaObj?.ruc || empresaObj?.Ruc || '';
    const empresaDireccion = empresaObj?.direccion || empresaObj?.Direccion || '';
    const empresaTelefono = empresaObj?.telefono || empresaObj?.Telefono || '';

    // Agrupar detalles por proveedor (codigo)
    const grupos: Map<string, { codigo: string; nombre: string; detalles: AutorizaPagoDet[] }> = new Map();
    for (const det of this.detallesAutorizacion) {
      const key = det.codigo || '000000';
      if (!grupos.has(key)) {
        grupos.set(key, { codigo: key, nombre: det.nombre || '', detalles: [] });
      }
      grupos.get(key)!.detalles.push(det);
    }

    // Construir filas de datos intercalando cabeceras de proveedor y totales parciales
    // Columnas: Codigo | Tipo | Documento | #Cuota Concepto | Fecha Emision | Fecha Venci. | Saldo | Dias Venc. | Dias x Venc. | Abono | Cancela | Valor
    const datos: any[][] = [];
    const filasProveedorHeader: number[] = [];
    const filasTotalParcial: number[] = [];
    const filasRegistros: number[] = [];

    let filaIndex = 0;
    let totalGeneralPago = 0;
    for (const [, grupo] of grupos) {
      // Fila cabecera de proveedor: codigo + nombre en primera columna (colSpan)
      datos.push([
        { content: grupo.codigo, styles: { fontStyle: 'bold' } },
        { content: grupo.nombre.toUpperCase(), colSpan: 11, styles: { fontStyle: 'bold', halign: 'left' } }
      ]);
      filasProveedorHeader.push(filaIndex);
      filaIndex++;

      // Filas de detalle
      for (const det of grupo.detalles) {
        const diasVenc = Number(det.dias_vencidos) || 0;
        const diasPositivos = diasVenc > 0 ? diasVenc : 0;
        const diasNegativos = diasVenc < 0 ? Math.abs(diasVenc) : 0;
        const abono = det.AB && String(det.AB) !== '0' ? '*' : '';
        const cancela = det.CA && String(det.CA) !== '0' ? '*' : '';

        datos.push([
          det.codigo || '',
          det.tipo || '',
          det.documento || '',
          `${det.cuota || ''} ${det.concepto || ''}`,
          this.formatDateToPdf(det.emision),
          this.formatDateToPdf(det.vencimiento),
          this.formatNumberPdf(Number(det.SaldoNeto || det.saldo || 0)),
          diasPositivos || '',
          diasNegativos || '',
          abono,
          cancela,
          this.formatNumberPdf(Number(det.valor) || 0)
        ]);
        filaIndex++;
      }

      // Fila # Registros y Total Parcial
      const totalParcial = grupo.detalles.reduce((s, d) => s + (Number(d.valor) || 0), 0);
      totalGeneralPago += totalParcial;
      datos.push([
        { content: `       # Registros  ${grupo.detalles.length}`, colSpan: 6, styles: { fontStyle: 'bold', halign: 'left' } },
        { content: 'Total Parcial', colSpan: 5, styles: { fontStyle: 'bold', halign: 'right' } },
        { content: this.formatNumberPdf(totalParcial), styles: { fontStyle: 'bold', halign: 'right' } }
      ]);
      filasRegistros.push(filaIndex);
      filaIndex++;
    }

    // Fila final: Total Pago (suma de todos los totales parciales)
    const filaTotalPagoIndex = filaIndex;
    datos.push([
      { content: `       Total Registros  ${this.detallesAutorizacion.length}`, colSpan: 6, styles: { fontStyle: 'bold', halign: 'left' } },
      { content: 'TOTAL PAGO', colSpan: 5, styles: { fontStyle: 'bold', halign: 'right' } },
      { content: this.formatNumberPdf(totalGeneralPago), styles: { fontStyle: 'bold', halign: 'right' } }
    ]);

    const head = [
      [
        { content: 'Codigo', styles: { halign: 'left' } },
        { content: 'Tipo', styles: { halign: 'center' } },
        { content: 'Documento', styles: { halign: 'left' } },
        { content: '#Cuota Concepto', styles: { halign: 'left' } },
        { content: 'Fecha\nEmision', styles: { halign: 'center' } },
        { content: 'Fecha\nVenci.', styles: { halign: 'center' } },
        { content: 'Saldo', styles: { halign: 'right' } },
        { content: 'Dias\nVenc.', styles: { halign: 'right' } },
        { content: 'Dias x\nVenc.', styles: { halign: 'right' } },
        { content: 'Abono', styles: { halign: 'center' } },
        { content: 'Cancela', styles: { halign: 'center' } },
        { content: 'Valor', styles: { halign: 'right' } }
      ]
    ];

    const columnStyles: Record<number, any> = {
      0: { cellWidth: 36, halign: 'left', fontSize: 6.5 },
      1: { cellWidth: 18, halign: 'center', fontSize: 6.5 },
      2: { cellWidth: 64, halign: 'left', fontSize: 6.5 },
      3: { cellWidth: 136, halign: 'left', fontSize: 6.5 },
      4: { cellWidth: 42, halign: 'center', fontSize: 6.5 },
      5: { cellWidth: 42, halign: 'center', fontSize: 6.5 },
      6: { cellWidth: 44, halign: 'right', fontSize: 6.5 },
      7: { cellWidth: 25, halign: 'right', fontSize: 6.5 },
      8: { cellWidth: 26, halign: 'right', fontSize: 6.5 },
      9: { cellWidth: 24, halign: 'center', fontSize: 6.5 },
      10: { cellWidth: 28, halign: 'center', fontSize: 6.5 },
      11: { cellWidth: 50, halign: 'right', fontSize: 6.5 }
    };

    await this.pdfService.exportarTabla({
      titulo: empresaNombre || 'LISTADO DE PAGOS AUTORIZADOS',
      subtitulo: `# De Autorizacion: ${numAut}        Estado: ${estadoCabecera}`,
      subtitulo2: `Fecha Registro: ${fechaCreacion}        Usuario Registro: ${usuarioCreacion}`,
      nombreArchivo: `autorizacion_pagos_${numAut}.pdf`,
      orientacion: 'p',
      theme: 'plain',
      styles: {
        fontSize: 6.5,
        cellPadding: 1.5,
        overflow: 'linebreak'
      },
      head,
      datos,
      columnStyles,
      headStyles: {
        fillColor: [255, 255, 255],
        textColor: [0, 0, 0],
        fontStyle: 'bold',
        fontSize: 6.5,
        cellPadding: 1.5,
        lineWidth: { top: 0.5, bottom: 0.5, left: 0, right: 0 },
        lineColor: [0, 0, 0]
      },
      didParseCell: (data: any) => {
        const rowIndex = data.row?.index;
        if (data.section === 'head') {
          data.cell.styles.cellPadding = 1.5;
        }
        if (data.section === 'body') {
          data.cell.styles.cellPadding = 1.5;
          // Estilo para filas cabecera de proveedor
          if (filasProveedorHeader.includes(rowIndex)) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fontSize = 7;
          }
          // Estilo para filas de total parcial / registros
          if (filasRegistros.includes(rowIndex)) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fontSize = 6.5;
          }
          // Estilo para fila de Total Pago general
          if (rowIndex === filaTotalPagoIndex) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fontSize = 7;
            data.cell.styles.fillColor = [242, 244, 247];
            data.cell.styles.lineWidth = { top: 0.75, bottom: 0.75, left: 0, right: 0 };
            data.cell.styles.lineColor = [0, 0, 0];
            data.cell.styles.cellPadding = 2.5;
          }
        }
      }
    });
  }

  /** Formatea fecha ISO a dd/MM/yyyy para PDF */
  private formatDateToPdf(dateStr: string | null | undefined): string {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return String(dateStr);
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      return `${dd}/${mm}/${yyyy}`;
    } catch {
      return String(dateStr);
    }
  }

  /** Formatea número con separador de miles (coma) y 2 decimales para PDF */
  private formatNumberPdf(value: number): string {
    if (!value && value !== 0) return '';
    return Number(value).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }
}
