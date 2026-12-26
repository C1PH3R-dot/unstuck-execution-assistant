import {useEffect, useState} from 'react';
import {getWorkflowLanguage, saveWorkflowLanguage, type WorkflowLanguageCode} from '../services/workflowLanguage';

export function useWorkflowLanguage(): [WorkflowLanguageCode, (language: WorkflowLanguageCode) => void] {
  const [language, setLanguage] = useState(getWorkflowLanguage);
  useEffect(() => {
    const syncLanguage = () => setLanguage(getWorkflowLanguage());
    window.addEventListener('unstuck:workflow-language-change', syncLanguage);
    window.addEventListener('storage', syncLanguage);
    return () => {
      window.removeEventListener('unstuck:workflow-language-change', syncLanguage);
      window.removeEventListener('storage', syncLanguage);
    };
  }, []);
  return [language, saveWorkflowLanguage];
}
