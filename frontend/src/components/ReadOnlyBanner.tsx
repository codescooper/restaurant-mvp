import { Eye } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

// Bandeau permanent pour un membre en lecture seule : consultation possible, aucune action.
// Le backend refuse déjà toute écriture (AUTH_009) ; ce bandeau pose l'attente côté UI.
export function ReadOnlyBanner() {
  const { isReadOnly, hasActiveRestaurant } = useAuth();
  if (!isReadOnly || !hasActiveRestaurant) return null;
  return (
    <div className="bg-sky-500/15 border-b border-sky-500/30 text-sky-200 px-4 py-2 flex items-center gap-2 text-sm">
      <Eye className="w-4 h-4 flex-shrink-0" />
      <span><b>Mode lecture seule</b> — vous pouvez consulter les écrans et télécharger les rapports, mais les actions de modification sont désactivées.</span>
    </div>
  );
}
