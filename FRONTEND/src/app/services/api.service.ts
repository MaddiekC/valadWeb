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

  getPagosTransacciones(empresaId?: number, fechaInicio?: string, fechaFin?: string, banco?: string): Observable<any> {
    let url = `${this.baseUrl}/pagosTransacciones?`;
    if (empresaId) url += `empresa_id=${empresaId}&`;
    if (fechaInicio) url += `fecha_inicio=${fechaInicio}&`;
    if (fechaFin) url += `fecha_fin=${fechaFin}&`;
    if (banco) url += `banco=${encodeURIComponent(banco)}&`;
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

  getCuposProv(empresaId?: number, codigoProveedor?: string): Observable<any> {
    let url = `${this.baseUrl}/cuposProv?`;
    if (empresaId) url += `empresa_id=${empresaId}&`;
    if (codigoProveedor) url += `codigo=${encodeURIComponent(codigoProveedor)}&`;
    if (url.endsWith('&') || url.endsWith('?')) {
      url = url.slice(0, -1);
    }
    return this.http.get(url);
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
}