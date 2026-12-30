/** Тело ответа об ошибке, одинаковое для всех маршрутов. */
export const apiError = (code: string, message: string) => ({ error: { code, message } });
