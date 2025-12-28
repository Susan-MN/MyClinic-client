import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import type { SlotConfig } from '../models/slot-config';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class SlotConfigService {
  private readonly http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/api/admin/slot-config`;
  private doctorApiUrl = `${environment.apiUrl}/api/doctors/slot-config`;

  /**
   * Get the slot configuration
   */
  getSlotConfig(): Observable<SlotConfig> {
    return this.http.get<SlotConfig>(this.apiUrl);
  }

  /**
   * Get the slot configuration (doctor accessible - read-only)
   */
  getSlotConfigForDoctor(): Observable<SlotConfig> {
    return this.http.get<SlotConfig>(this.doctorApiUrl);
  }
  /**
   * Update the slot configuration
   * @param config - The new slot configuration
   */
  updateSlotConfig(config: SlotConfig): Observable<SlotConfig> {
    return this.http.put<SlotConfig>(this.apiUrl, config);
  }
}
