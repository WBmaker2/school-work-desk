import { useEffect, useState } from 'react';
import { getAiStatus, getCachedAiStatus, subscribeAiStatus, type AiStatus } from './remote';

export function useAiStatus(): AiStatus {
  const [status, setStatus] = useState<AiStatus>(getCachedAiStatus());
  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeAiStatus((next) => {
      if (active) setStatus(next);
    });
    void getAiStatus().then((next) => {
      if (active) setStatus(next);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  return status;
}
