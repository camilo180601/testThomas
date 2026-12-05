import { HttpParams } from '@angular/common/http';

/** Convierte un objeto en HttpParams omitiendo valores vacíos, nulos o indefinidos. */
export function toParams(source: object): HttpParams {
  let params = new HttpParams();
  Object.entries(source).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') {
      params = params.set(key, String(value));
    }
  });
  return params;
}
