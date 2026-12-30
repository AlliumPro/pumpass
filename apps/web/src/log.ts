import { useQuery } from '@tanstack/react-query';
import { getLog } from './api.ts';

/** История для статистики. Показывает прежнюю, пока не пришла свежая. */
export const useLog = () => useQuery({ queryKey: ['log'], queryFn: getLog, staleTime: 0 });
