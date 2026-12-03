import { createRoot } from 'react-dom/client';
import { SyntheticConversationPage } from '../../src/features/synthetic-conversation/SyntheticConversationPage';
if (import.meta.env.DEV && import.meta.env.VITE_SYNTHETIC_CONVERSATION === 'true') createRoot(document.getElementById('root')!).render(<SyntheticConversationPage />);
