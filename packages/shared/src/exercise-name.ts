/**
 * Приводит название упражнения к ключу для поиска: регистр, «ё», дефисы, лишние пробелы
 * и знаки в конце не различают два названия.
 */
export function exerciseNameKey(name: string): string {
  return name
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[-–—]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s:.,;]+$/, '');
}
