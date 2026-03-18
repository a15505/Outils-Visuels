
import React, { useEffect, useState } from 'react';

interface Contributor {
  nom: string;
  prenom: string;
  organisation: string;
}

interface TermsModalProps {
  show: boolean;
  onClose: () => void;
}

const TermsModal: React.FC<TermsModalProps> = ({ show, onClose }) => {
  const [contributors, setContributors] = useState<Contributor[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (show && contributors.length === 0) {
      setLoading(true);
      fetch('contributeurs.csv')
        .then(response => {
            if (!response.ok) throw new Error("Fichier introuvable");
            return response.text();
        })
        .then(text => {
          const lines = text.split('\n').filter(line => line.trim() !== '');
          // Remove header row if it exists (Nom;Prénom...)
          const dataRows = lines.length > 0 && lines[0].toLowerCase().includes('nom') ? lines.slice(1) : lines;
          
          const parsed: Contributor[] = dataRows.map(line => {
            const parts = line.split(';');
            return {
              nom: parts[0]?.trim() || '',
              prenom: parts[1]?.trim() || '',
              organisation: parts[2]?.trim() || ''
            };
          });

          // Sort A-Z by Nom
          parsed.sort((a, b) => a.nom.localeCompare(b.nom));
          setContributors(parsed);
        })
        .catch(err => console.error("Erreur chargement CSV", err))
        .finally(() => setLoading(false));
    }
  }, [show, contributors.length]);

  if (!show) return null;

  return (
    <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 10000 }} tabIndex={-1}>
      <div className="modal-dialog modal-lg modal-dialog-scrollable">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">Conditions d'utilisation</h5>
            <button type="button" className="btn-close" onClick={onClose}></button>
          </div>
          <div className="modal-body">
            <div className="mb-4">
              <p>Cet outil propose la réutilisation et la modification de symboles ARASAAC.</p>
              <p>
                Les symboles pictographiques utilisés sont la propriété du Gouvernement d'Aragon et ont été créés par Sergio Palao pour ARASAAC (<a href="http://www.arasaac.org" target="_blank" rel="noreferrer">http://www.arasaac.org</a>), qui les distribuent sous Licence Creative Commons BY-NC-SA.
              </p>
              <p>D'autres symboles pictographiques ont également été créés par des collaborateurs.</p>
            </div>

            <div className="mb-4 bg-light p-3 rounded border">
                <h6 className="fw-bold">Vous êtes autorisé à :</h6>
                <ul className="mb-2">
                    <li><strong>Partager</strong> — copier, distribuer et communiquer le matériel par tous moyens et sous tous formats</li>
                    <li><strong>Adapter</strong> — remixer, transformer et créer à partir du matériel</li>
                </ul>
                <p className="mb-0 mt-3"><strong>Selon les conditions suivantes :</strong> Attribution, pas d’utilisation commerciale, partage dans les mêmes conditions.</p>
                <p className="mb-0 small text-muted mt-2">L'Offrant ne peut retirer les autorisations concédées par la licence tant que vous appliquez les termes de cette licence.</p>
            </div>

            <h6 className="fw-bold border-bottom pb-2 mb-3">Collaborateurs</h6>
            
            {loading ? (
                <div className="text-center py-3"><div className="spinner-border text-primary"></div></div>
            ) : (
                <div className="table-responsive">
                    <table className="table table-striped table-sm">
                        <thead className="table-light">
                            <tr>
                                <th>Nom</th>
                                <th>Prénom</th>
                                <th>Organisation</th>
                            </tr>
                        </thead>
                        <tbody>
                            {contributors.length > 0 ? contributors.map((c, idx) => (
                                <tr key={idx}>
                                    <td>{c.nom}</td>
                                    <td>{c.prenom}</td>
                                    <td>{c.organisation}</td>
                                </tr>
                            )) : (
                                <tr><td colSpan={3} className="text-center text-muted">Aucun contributeur chargé.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            <div className="mt-4 pt-3 border-top text-center fw-bold text-secondary">
                Création de l'outil : RÉCIT SED - Version V20
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Fermer</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TermsModal;
