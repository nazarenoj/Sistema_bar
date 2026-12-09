// Formatos de descarga de los reportes. El `value` viaja tal cual al backend como ?formato= (ver
// FORMATOS en src/services/reporteService.js) y la `ext` arma el nombre del archivo que se guarda.
export const FORMATOS = [
  { value: 'csv', label: 'CSV', ext: 'csv', hint: 'Texto liviano, abre en Excel o Google Sheets.' },
  { value: 'xlsx', label: 'Excel', ext: 'xlsx', hint: 'Planilla con el resumen en una hoja aparte y los montos con formato.' },
  { value: 'pdf', label: 'PDF', ext: 'pdf', hint: 'Listo para imprimir o archivar, con el resumen arriba.' },
  { value: 'json', label: 'JSON', ext: 'json', hint: 'Datos crudos, para respaldo o para pasarlos a otro sistema.' },
]

export const formatoPorValue = (value) => FORMATOS.find((f) => f.value === value) || FORMATOS[0]
