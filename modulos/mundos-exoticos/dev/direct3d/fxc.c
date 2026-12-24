// fxc.exe perfil fichero.hlsl … : compila cada HLSL con el d3dcompiler_47.dll de verdad y con las opciones de ANGLE. Dice los ms de procesador (no de reloj: no
// dependen de lo que haga a la vez la máquina), las instrucciones y los bytes. FXC_FLAGS cambia las opciones y VER=1 saca el código generado. Viene del de superficies.
#include <windows.h>
#include <stdio.h>
#include <stdlib.h>
typedef struct ID3DBlob ID3DBlob;
typedef struct { HRESULT (WINAPI *QI)(ID3DBlob*, void*, void**); ULONG (WINAPI *AddRef)(ID3DBlob*); ULONG (WINAPI *Release)(ID3DBlob*); LPVOID (WINAPI *Ptr)(ID3DBlob*); SIZE_T (WINAPI *Size)(ID3DBlob*); } V;
struct ID3DBlob { V *v; };
typedef HRESULT (WINAPI *PC)(LPCVOID, SIZE_T, LPCSTR, const void*, void*, LPCSTR, LPCSTR, UINT, UINT, ID3DBlob**, ID3DBlob**);
typedef HRESULT (WINAPI *PD)(LPCVOID, SIZE_T, UINT, LPCSTR, ID3DBlob**);
int main(int n, char **a) {
  char dll[MAX_PATH]; GetModuleFileNameA(NULL, dll, MAX_PATH); char *q = strrchr(dll, '\\'); strcpy(q + 1, "d3dcompiler_47.dll");
  HMODULE h = LoadLibraryExA(dll, NULL, LOAD_WITH_ALTERED_SEARCH_PATH); if (!h) { printf("sin dll %lu\n", GetLastError()); return 2; }
  PC comp = (PC)GetProcAddress(h, "D3DCompile"); PD des = (PD)GetProcAddress(h, "D3DDisassemble"); UINT flags = (1 << 15) | (1 << 14); /* OPTIMIZATION_LEVEL2 */
  char *op = getenv("FXC_FLAGS"); if (op && *op) flags = strtoul(op, 0, 0);
  for (int i = 2; i < n; i++) {
    FILE *f = fopen(a[i], "rb"); if (!f) { printf("%s no existe\n", a[i]); continue; } fseek(f, 0, SEEK_END); long t = ftell(f); rewind(f); char *s = malloc(t + 1); t = fread(s, 1, t, f); s[t] = 0; fclose(f);
    FILETIME x0,x1,k0,u0,k1,u1; GetThreadTimes(GetCurrentThread(),&x0,&x1,&k0,&u0); ID3DBlob *b = 0, *e = 0;
    HRESULT r = comp(s, t, a[i], NULL, NULL, "main", a[1], flags, 0, &b, &e); GetThreadTimes(GetCurrentThread(),&x0,&x1,&k1,&u1); double ms = ((((ULONGLONG)u1.dwHighDateTime<<32)|u1.dwLowDateTime)-(((ULONGLONG)u0.dwHighDateTime<<32)|u0.dwLowDateTime)+(((ULONGLONG)k1.dwHighDateTime<<32)|k1.dwLowDateTime)-(((ULONGLONG)k0.dwHighDateTime<<32)|k0.dwLowDateTime))/10000.0;
    long ins = -1; if (b && des) { ID3DBlob *d = 0; if (SUCCEEDED(des(b->v->Ptr(b), b->v->Size(b), 0, 0, &d)) && d) { char *p = strstr((char*)d->v->Ptr(d), "Approximately "); if (p) ins = atol(p + 14); if (getenv("VER") && *getenv("VER")) printf("%s\n", (char*)d->v->Ptr(d)); d->v->Release(d); } }
    printf("%8.0f ms  %6ld instr  %7ld bytes  %s %s\n", ms, ins, b ? (long)b->v->Size(b) : 0, a[i], FAILED(r) ? "FALLA" : ""); if (FAILED(r) && e) { char *x = strstr((char*)e->v->Ptr(e), "error"); printf("%.300s\n", x ? x : (char*)e->v->Ptr(e)); } fflush(stdout); if (b) b->v->Release(b); if (e) e->v->Release(e); free(s);
  }
  return 0;
}
