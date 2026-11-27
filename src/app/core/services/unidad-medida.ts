import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';

export interface UnidadMedida {
  idUnidad?: number;
  id?: number;
  abreviatura: string;
  nombre: string;
  activo?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class UnidadMedidaService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/unidades-medida`;

  listar(): Observable<UnidadMedida[]> {
    return this.http.get<UnidadMedida[]>(this.apiUrl);
  }
}