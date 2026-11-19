import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, map, Observable, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { jwtDecode } from 'jwt-decode';
import { UserService } from './user.service';
import { PermissionService } from '../services/permission.service';
import { Router } from '@angular/router';

interface JwtPayload {
  username: string;
  id: number;
  exp?: number;
  iat?: number;
}

interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

@Injectable({
  providedIn: 'root'
})
export class AuthserviceService {
  private baseUrl = environment.apiUrl;
  private tokenKey = 'jwt_token';
  private loggedIn = new BehaviorSubject<boolean>(this.hasToken());
  private expirationTimer?: any;

  constructor(
    private http: HttpClient, 
    private userService: UserService, 
    private permissionService: PermissionService,
    private router: Router
  ) {
    const token = this.getToken();
    if (token) {
      if (this.isTokenExpired(token)) {
        this.logout();
      } else {
        try {
          const decoded = jwtDecode<JwtPayload>(token);
          this.userService.setUser({
            username: decoded.username,
            id: decoded.id
          });
          this.startExpirationTimer(token);
        } catch (e) {
          console.error('Error al decodificar token en constructor', e);
          this.userService.clearUser();
          this.logout();
        }
      }
    }
  }

  isTokenExpired(token?: string | null): boolean {
    const t = token ?? this.getToken();
    if (!t) return true;

    try {
      const decoded = jwtDecode<JwtPayload>(t);
      if (!decoded || !decoded.exp) return false;
      return Date.now() >= decoded.exp * 1000;
    } catch {
      return true;
    }
  }

  private startExpirationTimer(token: string): void {
    this.clearExpirationTimer();
    try {
      const decoded = jwtDecode<JwtPayload>(token);
      if (decoded && decoded.exp) {
        const expiresInMs = (decoded.exp * 1000) - Date.now();
        if (expiresInMs > 0) {
          this.expirationTimer = setTimeout(() => {
            this.logout();
            this.router.navigate(['/login']);
          }, expiresInMs);
        } else {
          this.logout();
          this.router.navigate(['/login']);
        }
      }
    } catch (e) {
      console.error('Error al iniciar temporizador de expiración de sesión', e);
    }
  }

  private clearExpirationTimer(): void {
    if (this.expirationTimer) {
      clearTimeout(this.expirationTimer);
      this.expirationTimer = undefined;
    }
  }

  login(username: string, password: string): Observable<LoginResponse> {
    console.log('Intentando iniciar sesión con:', username);

    return this.http.post<LoginResponse>(`${this.baseUrl}/auth/login`, { username, password })
      .pipe(
        tap(response => {
          localStorage.setItem(this.tokenKey, response.access_token);
          this.loggedIn.next(true);

          const decoded = jwtDecode<JwtPayload>(response.access_token);
          this.userService.setUser({
            username: decoded.username,
            id: decoded.id
          });
          this.startExpirationTimer(response.access_token);
          this.loadPermissions().subscribe();
        })
      );
  }

  private loadPermissions(): Observable<number[]> {
    const headers = { Authorization: `Bearer ${this.getToken()}` };
    return this.http.get<number[]>(`${this.baseUrl}/me/permissions`, { headers })
      .pipe(
        tap(list => this.permissionService.setPermissions(list))
      );
  }

  logout(): void {
    this.clearExpirationTimer();
    localStorage.removeItem(this.tokenKey);
    this.loggedIn.next(false);
    this.userService.clearUser();
  }

  isLoggedIn(): Observable<boolean> {
    return this.loggedIn.asObservable();
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  hasToken(): boolean {
    const token = this.getToken();
    if (!token) return false;
    if (this.isTokenExpired(token)) {
      this.logout();
      return false;
    }
    return true;
  }

  getUserInfo(): string | null {
    const token = this.getToken();
    if (token) {
      try {
        const decoded = jwtDecode<JwtPayload>(token);
        return decoded.username;
      } catch (e) {
        console.error('Token inválido:', e);
        return null;
      }
    }
    return null;
  }

  getUserId(): number | null {
    const token = this.getToken();
    if (token) {
      try {
        const decoded = jwtDecode<JwtPayload>(token);
        return decoded.id;
      } catch (e) {
        console.error('Token inválido:', e);
        return null;
      }
    }
    return null;
  }
}
