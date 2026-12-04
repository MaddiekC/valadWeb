import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

//import { EncryptionService } from './encryption.service';
export interface ParametrosAts {
  empresa_id: number | string;
  mes: string;    // '06'
  anio: string;   // '2026'
  accion: 'vista_previa' | 'generar_xml';
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private baseUrl: string = environment.apiUrl;

  constructor(private http: HttpClient) {
  }

  //-----Empresas--------//
  getEmpresas(): Observable<any> {
    return this.http.get(`${this.baseUrl}/empresas`);
  }
  getEmpresa(id: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/empresas/${id}`);
  }

  //-----Cheques--------//
  getPagosCheques(empresaId?: number, fechaInicio?: string, fechaFin?: string, banco?: string): Observable<any> {
    let url = `${this.baseUrl}/pagosCheques?`;
    if (empresaId) url += `empresa_id=${empresaId}&`;
    if (fechaInicio) url += `fecha_inicio=${fechaInicio}&`;
    if (fechaFin) url += `fecha_fin=${fechaFin}&`;
    if (banco) url += `banco=${encodeURIComponent(banco)}&`;
    if (url.endsWith('&') || url.endsWith('?')) {
      url = url.slice(0, -1);
    }
    return this.http.get(url);
  }

  getPagosTransacciones(empresaId?: number, fechaInicio?: string, fechaFin?: string, banco?: string, cuentaContable?: string): Observable<any> {
    let url = `${this.baseUrl}/pagosTransacciones?`;
    if (empresaId) url += `empresa_id=${empresaId}&`;
    if (fechaInicio) url += `fecha_inicio=${fechaInicio}&`;
    if (fechaFin) url += `fecha_fin=${fechaFin}&`;
    if (banco) url += `banco=${encodeURIComponent(banco)}&`;
    if (cuentaContable) url += `cuenta_contable=${encodeURIComponent(cuentaContable)}&`;
    if (url.endsWith('&') || url.endsWith('?')) {
      url = url.slice(0, -1);
    }
    return this.http.get(url);
  }

  getAutPagos(empresaId?: number, fechaCorte?: string, codigoProveedor?: string): Observable<any> {
    let url = `${this.baseUrl}/autPagos?`;
    if (empresaId) url += `empresa_id=${empresaId}&`;
    if (fechaCorte) url += `fecha_fin=${fechaCorte}&`;
    if (codigoProveedor) url += `codigo=${encodeURIComponent(codigoProveedor)}&`;
    if (url.endsWith('&') || url.endsWith('?')) {
      url = url.slice(0, -1);
    }
    return this.http.get(url);
  }

  getAutPagosAp(empresaId?: number, fechaCorte?: string, codigoProveedor?: string): Observable<any> {
    let url = `${this.baseUrl}/autPagosAp?`;
    if (empresaId) url += `empresa_id=${empresaId}&`;
    if (fechaCorte) url += `fechaCorte=${fechaCorte}&`;
    if (codigoProveedor) url += `codigo=${encodeURIComponent(codigoProveedor)}&`;
    if (url.endsWith('&') || url.endsWith('?')) {
      url = url.slice(0, -1);
    }
    return this.http.get(url);
  }

  insertaAutPago(payload: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/insertaAutPago`, payload);
  }

  getAutPagosHist(empresaId?: number, fechaCorte?: string, codigoProveedor?: string): Observable<any> {
    let url = `${this.baseUrl}/autPagosHist?`;
    if (empresaId) url += `empresa_id=${empresaId}&`;
    if (fechaCorte) url += `fechaCorte=${fechaCorte}&`;
    if (codigoProveedor) url += `codigo=${encodeURIComponent(codigoProveedor)}&`;
    if (url.endsWith('&') || url.endsWith('?')) {
      url = url.slice(0, -1);
    }
    return this.http.get(url);
  }

  getAutPagosDetalles(empresaId?: number, numero?: string | number, codigoProveedor?: string): Observable<any> {
    let url = `${this.baseUrl}/autPagosDetalles?`;
    if (empresaId) url += `empresa_id=${empresaId}&`;
    if (numero !== undefined && numero !== null) url += `numero=${encodeURIComponent(numero)}&`;
    if (codigoProveedor) url += `codigo=${encodeURIComponent(codigoProveedor)}&`;
    if (url.endsWith('&') || url.endsWith('?')) {
      url = url.slice(0, -1);
    }
    return this.http.get(url);
  }

  actualizarAutPagoDetalle(id: number, payload: any): Observable<any> {
    return this.http.put(`${this.baseUrl}/autPagosDetalles/${id}`, payload);
  }

  eliminarAutPagoDetalle(id: number, empresaId?: number): Observable<any> {
    let url = `${this.baseUrl}/autPagosDetalles/${id}`;
    if (empresaId) {
      url += `?empresa_id=${empresaId}`;
    }
    return this.http.delete(url);
  }

  eliminarAutPago(numero: string | number, empresaId?: number, idFila?: number): Observable<any> {
    let url = `${this.baseUrl}/autPagos/${encodeURIComponent(numero)}`;
    const params: string[] = [];
    if (empresaId) params.push(`empresa_id=${empresaId}`);
    if (idFila) params.push(`id_fila=${idFila}`);
    if (params.length > 0) {
      url += `?${params.join('&')}`;
    }
    return this.http.delete(url);
  }

  agregarDetallesAutPago(payload: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/agregarDetallesAutPago`, payload);
  }

  getCuposProv(empresaId?: number, codigoProveedor?: string, fechaCorte?: string): Observable<any> {
    let url = `${this.baseUrl}/cuposProv?`;
    if (empresaId) url += `empresa_id=${empresaId}&`;
    if (codigoProveedor) url += `codigo=${encodeURIComponent(codigoProveedor)}&`;
    if (fechaCorte) url += `fechaCorte=${encodeURIComponent(fechaCorte)}&`;
    if (url.endsWith('&') || url.endsWith('?')) {
      url = url.slice(0, -1);
    }
    return this.http.get(url);
  }

  //-----Orden de Pago (TipoPagoController)--------//
  getTipoPagoCuposProv(empresaId?: number, codigoProveedor?: string, fechaCorte?: string): Observable<any> {
    let url = `${this.baseUrl}/tipo-pago/cuposProv?`;
    if (empresaId) url += `empresa_id=${empresaId}&`;
    if (codigoProveedor) url += `codigo=${encodeURIComponent(codigoProveedor)}&`;
    if (fechaCorte) url += `fechaCorte=${encodeURIComponent(fechaCorte)}&`;
    if (url.endsWith('&') || url.endsWith('?')) {
      url = url.slice(0, -1);
    }
    return this.http.get(url);
  }

  getTipoPagoAutPagosAp(empresaId?: number, fechaCorte?: string, codigoProveedor?: string): Observable<any> {
    let url = `${this.baseUrl}/tipo-pago/autPagosAp?`;
    if (empresaId) url += `empresa_id=${empresaId}&`;
    if (fechaCorte) url += `fechaCorte=${fechaCorte}&`;
    if (codigoProveedor) url += `codigo=${encodeURIComponent(codigoProveedor)}&`;
    if (url.endsWith('&') || url.endsWith('?')) {
      url = url.slice(0, -1);
    }
    return this.http.get(url);
  }

  insertaTipoPagoAutPago(payload: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/tipo-pago/insertaAutPago`, payload);
  }

  getTipoPagoAutPagosHist(empresaId?: number, fechaCorte?: string, codigoProveedor?: string): Observable<any> {
    let url = `${this.baseUrl}/tipo-pago/autPagosHist?`;
    if (empresaId) url += `empresa_id=${empresaId}&`;
    if (fechaCorte) url += `fechaCorte=${fechaCorte}&`;
    if (codigoProveedor) url += `codigo=${encodeURIComponent(codigoProveedor)}&`;
    if (url.endsWith('&') || url.endsWith('?')) {
      url = url.slice(0, -1);
    }
    return this.http.get(url);
  }

  getTipoPagoAutPagosDetalles(empresaId?: number, numero?: string | number, codigoProveedor?: string): Observable<any> {
    let url = `${this.baseUrl}/tipo-pago/autPagosDetalles?`;
    if (empresaId) url += `empresa_id=${empresaId}&`;
    if (numero !== undefined && numero !== null) url += `numero=${encodeURIComponent(numero)}&`;
    if (codigoProveedor) url += `codigo=${encodeURIComponent(codigoProveedor)}&`;
    if (url.endsWith('&') || url.endsWith('?')) {
      url = url.slice(0, -1);
    }
    return this.http.get(url);
  }

  actualizarTipoPagoAutPagoDetalle(id: number, payload: any): Observable<any> {
    return this.http.put(`${this.baseUrl}/tipo-pago/autPagosDetalles/${id}`, payload);
  }

  eliminarTipoPagoAutPagoDetalle(id: number, empresaId?: number): Observable<any> {
    let url = `${this.baseUrl}/tipo-pago/autPagosDetalles/${id}`;
    if (empresaId) {
      url += `?empresa_id=${empresaId}`;
    }
    return this.http.delete(url);
  }

  eliminarTipoPagoAutPago(numero: string | number, empresaId?: number, idFila?: number): Observable<any> {
    let url = `${this.baseUrl}/tipo-pago/autPagos/${encodeURIComponent(numero)}`;
    const params: string[] = [];
    if (empresaId) params.push(`empresa_id=${empresaId}`);
    if (idFila) params.push(`id_fila=${idFila}`);
    if (params.length > 0) {
      url += `?${params.join('&')}`;
    }
    return this.http.delete(url);
  }

  agregarTipoPagoDetallesAutPago(payload: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/tipo-pago/agregarDetallesAutPago`, payload);
  }

  //-----ATS--------//
  getAts(ats: ParametrosAts): Observable<any> {
    return this.http.post(`${this.baseUrl}/ats/procesar`, ats);
  }

  getCatalogoRetenciones(): Observable<any> {
    return this.http.get(`${this.baseUrl}/ats/catalogo-retenciones`);
  }

  //-----USUARIOS-------//
  getUsuarios(): Observable<any> {
    return this.http.get(`${this.baseUrl}/usuarios`);
  }
  postUsuario(usuario: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/usuarios`, usuario);
  }
  putUsuarioInactive(id: number): Observable<any> {
    return this.http.put(`${this.baseUrl}/usuarios/${id}/inactive`, {});
  }
  //-----Permisos-------//
  getTransacciones(): Observable<any> {
    return this.http.get(`${this.baseUrl}/transacciones`);
  }
  getUserTransacciones(id: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/usuarios/${id}/transacciones`);
  }
  updateUserTransacciones(id: number, transaccionIds: number[]): Observable<any> {
    return this.http.put(`${this.baseUrl}/usuarios/${id}/transacciones`, { transacciones: transaccionIds });
  }

  getUserEmpresas(id: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/usuarios/${id}/empresas`);
  }

  updateUserEmpresas(id: number, empresaIds: any[]): Observable<any> {
    return this.http.put(`${this.baseUrl}/usuarios/${id}/empresas`, { empresas: empresaIds });
  }

  getEmpresasParaAsignar(): Observable<any> {
    return this.http.get(`${this.baseUrl}/empresas?all=true`);
  }

  actualizarAutorizacionRetencion(params: {
    empresa_id: string | number;
    id_fila: string;
    autretencion1: string;
  }): Observable<any> {
    return this.http.put(`${this.baseUrl}/ats/retencion/autorizacion`, params);
  }

  //-----INVENTARIO EQUIPOS-------//
  getInventarioEquipos(filtros?: { tipo?: string; lugar?: string; buscar?: string }): Observable<any[]> {
    let url = `${this.baseUrl}/inventario-equipos?`;
    if (filtros?.tipo) url += `tipo=${encodeURIComponent(filtros.tipo)}&`;
    if (filtros?.lugar) url += `lugar=${encodeURIComponent(filtros.lugar)}&`;
    if (filtros?.buscar) url += `buscar=${encodeURIComponent(filtros.buscar)}&`;
    if (url.endsWith('&') || url.endsWith('?')) {
      url = url.slice(0, -1);
    }
    return this.http.get<any[]>(url);
  }

  getInventarioTipos(): Observable<string[]> {
    return this.http.get<string[]>(`${this.baseUrl}/inventario-equipos/tipos`);
  }

  getInventarioLugares(): Observable<string[]> {
    return this.http.get<string[]>(`${this.baseUrl}/inventario-equipos/lugares`);
  }

  getInventarioEquipo(id: number): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/inventario-equipos/${id}`);
  }

  postInventarioEquipo(data: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/inventario-equipos`, data);
  }

  putInventarioEquipo(id: number, data: any): Observable<any> {
    return this.http.put<any>(`${this.baseUrl}/inventario-equipos/${id}`, data);
  }

  deleteInventarioEquipo(id: number): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/inventario-equipos/${id}`);
  }
}