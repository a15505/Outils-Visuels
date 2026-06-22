
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { GalleryImage } from '../types';
import { v4 as uuidv4 } from 'uuid';

interface ImagePickerModalProps {
    show: boolean;
    onClose: () => void;
    onSelectImage: (url: string) => void;
    galleryImages: GalleryImage[];
    onUploadImage: (fileStr: string, name: string, tags: string[]) => void;
    onDeleteImage: (id: string) => void;
    onAddGalleryImage?: (img: GalleryImage) => void;
    projectImageUrls?: string[];
}

const ImagePickerModal: React.FC<ImagePickerModalProps> = ({
    show,
    onClose,
    onSelectImage,
    galleryImages,
    onUploadImage,
    onDeleteImage,
    onAddGalleryImage,
    projectImageUrls = []
}) => {
    const [activeTab, setActiveTab] = useState<'gallery' | 'arasaac' | 'url' | 'upload' | 'ai'>('gallery');
    const [hoveredId, setHoveredId] = useState<string | null>(null);
    const [copyToast, setCopyToast] = useState<{ visible: boolean; x: number; y: number; success: boolean }>({ visible: false, x: 0, y: 0, success: true });
    const [customUrl, setCustomUrl] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [activeCategory, setActiveCategory] = useState<string | null>(null);
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearchTerm(searchTerm), 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    // Local Images from `images_index.json`
    const [localImages, setLocalImages] = useState<GalleryImage[]>([]);

    useEffect(() => {
        if (show) {
            fetch('./galerie/images_index.json')
                .then(res => res.json())
                .then(data => {
                    // --- Sécurité : Valider que les chemins sont relatifs simples ---
                    const isSafeRelativePath = (p: any): boolean =>
                        typeof p === 'string' &&
                        p.length > 0 &&
                        !p.startsWith('http') &&
                        !p.startsWith('/') &&
                        !p.includes('..') &&
                        !/[<>:"\\|?*]/.test(p);

                    const parsed: GalleryImage[] = (Array.isArray(data) ? data : []).flatMap((item: any) => {
                        if (!isSafeRelativePath(item.file)) return [];
                        return [{
                            id: uuidv4(),
                            url: `./galerie/${item.file}`,
                            thumbnailUrl: isSafeRelativePath(item.thumbnail) ? `./galerie/${item.thumbnail}` : undefined,
                            name: typeof item.name === 'string' ? item.name.slice(0, 200) : 'Image',
                            category: typeof item.category === 'string' ? item.category.slice(0, 100) : undefined,
                            tags: Array.isArray(item.tags) ? item.tags.filter((t: any) => typeof t === 'string').slice(0, 20) : [],
                            isUserUploaded: false
                        }];
                    });
                    setLocalImages(parsed);
                })
                .catch(err => console.warn("Aucun images_index.json trouvé :", err));
        }
    }, [show]);

    // ARASAAC State
    const [arasaacQuery, setArasaacQuery] = useState('');
    const [arasaacResults, setArasaacResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [searchColor, setSearchColor] = useState(true);

    // Upload State
    const [uploadPreview, setUploadPreview] = useState<string | null>(null);
    const [uploadName, setUploadName] = useState('');
    const [uploadTags, setUploadTags] = useState('');
    const [isDragging, setIsDragging] = useState(false);
    const [showUploadMeta, setShowUploadMeta] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // AI State
    const [aiContext, setAiContext] = useState("Rôle : Agis comme un illustrateur expert en création de matériel pédagogique et visuel pour des élèves ayant un Trouble du Spectre de l'Autisme (TSA).\n\nObjectif : Génère une image claire, épurée et explicite pour illustrer l'action.");
    const [aiActionDesc, setAiActionDesc] = useState("Se laver les mains");
    const [aiResultPreview, setAiResultPreview] = useState<string | null>(null);
    const [aiFilename, setAiFilename] = useState('');
    const [aiTags, setAiTags] = useState('');

    // AI Prompt Options
    const [aiOptWhiteBg, setAiOptWhiteBg] = useState(true);
    const [aiOptNoColor, setAiOptNoColor] = useState(true);
    const [aiOptOutlines, setAiOptOutlines] = useState(true);
    const [aiOptSquare, setAiOptSquare] = useState(true);
    const [aiOptSimplify, setAiOptSimplify] = useState(true);

    // Filter logic for local gallery
    const categories = useMemo(() => {
        const cats = new Set<string>();
        if (projectImageUrls.length > 0) cats.add("Images locales");
        localImages.forEach(img => { if (img.category) cats.add(img.category); });
        galleryImages.forEach(img => { if (img.category) cats.add(img.category); });
        return Array.from(cats).sort((a, b) => {
            if (a === "Images locales") return -1;
            if (b === "Images locales") return 1;
            return a.localeCompare(b);
        });
    }, [localImages, galleryImages, projectImageUrls]);

    const filteredImages = useMemo(() => {
        // 1. Initial base from fixed gallery and user uploads
        let combinedGallery = [...localImages, ...galleryImages];

        // 2. Add project-specific "local" images (those actually used in the current project)
        // This ensures they appear in "Toutes" even if not in the official gallery
        const existingUrls = new Set(combinedGallery.map(i => i.url));
        const missingProjectUrls = projectImageUrls.filter(url => !existingUrls.has(url));

        const projectImages: GalleryImage[] = missingProjectUrls.map(url => {
            let name = "Image du projet";
            try {
                const urlObj = new URL(url);
                if (urlObj.hostname.includes('arasaac')) name = "Picto ARASAAC";
                else name = url.split('/').pop() || "Image externe";
            } catch (e) { }

            return {
                id: "project-" + url,
                url,
                name,
                category: "Images locales",
                tags: ["Projet"],
                isUserUploaded: false
            };
        });

        // Combine everything
        combinedGallery = [...combinedGallery, ...projectImages];

        // 3. Apply category filter
        if (activeCategory === "__PROJET__") {
            // Filtre "Projet" : toutes les images effectivement utilisées dans le projet
            combinedGallery = combinedGallery.filter(img => img.tags.includes("Projet") || img.category === "Images locales");
        } else if (activeCategory === "Images locales") {
            combinedGallery = combinedGallery.filter(img => img.category === "Images locales" || img.tags.includes("Projet"));
        } else if (activeCategory) {
            combinedGallery = combinedGallery.filter(img => img.category === activeCategory);
        }

        // 4. Apply search filter
        if (!debouncedSearchTerm) return combinedGallery;
        const lowerTerm = debouncedSearchTerm.toLowerCase();
        return combinedGallery.filter(img =>
            img.name.toLowerCase().includes(lowerTerm) ||
            img.tags.some(tag => tag.toLowerCase().includes(lowerTerm))
        );
    }, [debouncedSearchTerm, activeCategory, galleryImages, localImages, projectImageUrls]);

    // --- ARASAAC SEARCH (avec timeout de 10s) ---
    const searchArasaacApi = async (query: string, setter: (data: any[]) => void) => {
        if (!query.trim()) return;
        setIsSearching(true);
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);
        try {
            const response = await fetch(
                `https://api.arasaac.org/api/pictograms/fr/search/${encodeURIComponent(query)}`,
                { signal: controller.signal }
            );
            clearTimeout(timeoutId);
            if (response.ok) {
                const data = await response.json();
                setter(data);
            } else {
                setter([]);
            }
        } catch (error: any) {
            clearTimeout(timeoutId);
            if (error.name !== 'AbortError') {
                console.error("Erreur ARASAAC", error);
            } else {
                console.warn("Requête ARASAAC annulée (timeout)");
            }
            setter([]);
        } finally {
            setIsSearching(false);
        }
    };

    const handleArasaacSearch = () => searchArasaacApi(arasaacQuery, setArasaacResults);


    const handleSelectArasaac = (item: any) => {
        const imgUrl = `https://api.arasaac.org/api/pictograms/${item._id}?color=${searchColor}`;
        const tags = item.tags || [];
        const name = (item.keywords && item.keywords.length > 0) ? item.keywords[0].keyword : arasaacQuery;

        if (onAddGalleryImage) {
            onAddGalleryImage({
                id: uuidv4(),
                url: imgUrl,
                name: name,
                tags: tags,
                isUserUploaded: false
            });
        }
        onSelectImage(imgUrl);
        setArasaacQuery('');
        setArasaacResults([]);
    };



    const handleCopyPrompt = () => {
        let extraInstructions = "";
        if (aiOptWhiteBg) extraInstructions += " L'arrière-plan doit être blanc uni.";
        if (aiOptNoColor) extraInstructions += " L'image doit être en noir et blanc, sans couleurs.";
        if (aiOptOutlines) extraInstructions += " Style dessin au trait (line art) uniquement, contours noirs, pas de remplissage.";
        if (aiOptSquare) extraInstructions += " Le format de l'image doit être carré.";
        if (aiOptSimplify) extraInstructions += " N’inclus pas d’écriture. Simplifie l’image au maximum en enlevant tout détails, par exemple ne pas mettre beaucoup de bulles et d’éclaboussures pour un pictogramme montrant comment se laver les mains.";

        const prompt = `${aiContext}\n\nDescription de l'action : ${aiActionDesc}\n\nConsignes supplémentaires :${extraInstructions}`;

        navigator.clipboard.writeText(prompt).then(() => {
            alert("Prompt copié ! Collez-le dans votre IA générative.");
        });
    };

    const handleAiImport = () => {
        if (aiResultPreview && aiFilename) {
            const tagsArray = aiTags.split(',').map(t => t.trim()).filter(t => t);
            onUploadImage(aiResultPreview, aiFilename, tagsArray.length > 0 ? tagsArray : ['IA', 'Généré']);
            // Reset
            setAiResultPreview(null);
            setAiContext("Rôle : Agis comme un illustrateur expert en création de matériel pédagogique et visuel pour des élèves ayant un Trouble du Spectre de l'Autisme (TSA).\n\nObjectif : Génère une image claire, épurée et explicite pour illustrer l'action.");
            setAiActionDesc("Se laver les mains");
            setAiFilename('');
            setAiTags('');

            setAiOptWhiteBg(true);
            setAiOptNoColor(true);
            setAiOptOutlines(true);
            setAiOptSquare(true);
            setAiOptSimplify(true);

            setActiveTab('gallery');
        }
    };

    const handleCopyImage = (e: React.MouseEvent, url: string) => {
        e.stopPropagation();
        const { clientX, clientY } = e;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.drawImage(img, 0, 0);

            canvas.toBlob((blob) => {
                if (blob) {
                    navigator.clipboard.write([
                        new ClipboardItem({ 'image/png': blob })
                    ]).then(() => {
                        setCopyToast({ visible: true, x: clientX, y: clientY, success: true });
                        setTimeout(() => setCopyToast(t => ({ ...t, visible: false })), 2000);
                    }).catch(err => {
                        console.error('Erreur de copie:', err);
                        setCopyToast({ visible: true, x: clientX, y: clientY, success: false });
                        setTimeout(() => setCopyToast(t => ({ ...t, visible: false })), 2500);
                    });
                }
            }, 'image/png');
        };
        img.src = url;
    };

    // Reusing the download logic via helper with metadata support
    const downloadImageHelper = (url: string, name: string, tags?: string) => {
        const img = new Image();
        img.src = url;
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);

            let jpegData = canvas.toDataURL('image/jpeg', 1.0);

            // Add Metadata if piexif is available
            // @ts-ignore
            if (window.piexif) {
                // @ts-ignore
                const piexif = window.piexif;
                const zeroth: any = {};
                const exif: any = {};
                const gps: any = {};

                const toUCS2 = (str: string) => {
                    const res = [];
                    for (let i = 0; i < str.length; i++) {
                        const code = str.charCodeAt(i);
                        res.push(code & 0x00FF);
                        res.push((code & 0xFF00) >> 8);
                    }
                    res.push(0, 0);
                    return res;
                };

                zeroth[0x9C9B] = toUCS2(name); // Title

                if (tags) {
                    const tagsArray = tags.split(',').map(t => t.trim()).filter(t => t);
                    if (tagsArray.length > 0) {
                        zeroth[0x9C9E] = toUCS2(tagsArray.join(';')); // Keywords
                    }
                }

                const exifBytes = piexif.dump({ "0th": zeroth, "Exif": exif, "GPS": gps });
                jpegData = piexif.insert(exifBytes, jpegData);
            }

            const link = document.createElement('a');
            link.href = jpegData;
            link.download = `${name}.jpg`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        };
    };

    // --- GLOBAL PASTE HANDLER ---
    useEffect(() => {
        if (!show) return;

        const handlePaste = (e: ClipboardEvent) => {
            const items = e.clipboardData?.items;
            if (!items) return;

            for (let i = 0; i < items.length; i++) {
                if (items[i].type.indexOf('image') !== -1) {
                    const blob = items[i].getAsFile();
                    if (blob) {
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                            const res = ev.target?.result as string;
                            if (activeTab === 'upload') {
                                setUploadPreview(res);
                                setUploadName("Image_Collee");
                            } else if (activeTab === 'ai') {
                                setAiResultPreview(res);
                                if (!aiFilename) setAiFilename("Image_Generee_IA");
                            }
                        };
                        reader.readAsDataURL(blob);
                    }
                    break;
                }
            }
        };

        window.addEventListener('paste', handlePaste);
        return () => window.removeEventListener('paste', handlePaste);
    }, [show, activeTab, aiFilename]);

    if (!show) return null;

    // File processing for Upload Tab (Drag/Drop/Select)
    const processFile = (file: File) => {
        // --- Sécurité : Bloquer les SVG ---
        if (file.type === 'image/svg+xml') {
            alert('Les fichiers SVG ne sont pas acceptés pour des raisons de sécurité.');
            return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
            setUploadPreview(reader.result as string);
            setUploadName(file.name.split('.').slice(0, -1).join('.').slice(0, 200));
        };
        reader.readAsDataURL(file);
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) processFile(file);
    };

    const handleClearUpload = (e: React.MouseEvent) => {
        e.stopPropagation();
        setUploadPreview(null);
        setUploadName('');
        setUploadTags('');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
    const handleDragLeave = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); };
    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) processFile(file);
    };

    const handleImport = () => {
        if (uploadPreview && uploadName) {
            const tagsArray = uploadTags.split(',').map(t => t.trim()).filter(t => t !== '');
            onUploadImage(uploadPreview, uploadName, tagsArray);
            setUploadPreview(null);
            setUploadName('');
            setUploadTags('');
            setActiveTab('gallery');
        }
    };

    // --- URL VALIDATION (Sécurité) ---
    const handleCustomUrlSubmit = () => {
        const trimmed = customUrl.trim();
        if (!trimmed) return;

        // Refuser les schémas dangereux (javascript:, vbscript:, etc.)
        const dangerous = /^(javascript|vbscript|data:text|data:application)/i;
        if (dangerous.test(trimmed)) {
            alert("URL non autorisée. Seules les URLs https://, http:// ou data:image/ sont acceptées.");
            return;
        }

        // --- Sécurité : Bloquer les SVG (peuvent contenir du JS embarqué) ---
        if (/^data:image\/svg/i.test(trimmed)) {
            alert("Les images SVG ne sont pas acceptées pour des raisons de sécurité.");
            return;
        }

        // Valider le format via l'API URL native
        try {
            const parsed = new URL(trimmed);
            const allowedProtocols = ['https:', 'http:', 'data:'];
            if (!allowedProtocols.includes(parsed.protocol)) {
                alert(`Protocole "${parsed.protocol}" non autorisé. Utilisez https:// ou http://.`);
                return;
            }
            // Pour data:, vérifier que c'est bien une image
            if (parsed.protocol === 'data:' && !trimmed.startsWith('data:image/')) {
                alert("Seules les images sont acceptées en format data: (ex: data:image/png).");
                return;
            }
        } catch {
            alert("L'URL saisie n'est pas valide.");
            return;
        }

        onSelectImage(trimmed);
        setCustomUrl('');
    };

    return (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 10000 }} tabIndex={-1}>
            {/* Toast de confirmation copie */}
            {copyToast.visible && (
                <div
                    style={{
                        position: 'fixed',
                        left: copyToast.x + 12,
                        top: copyToast.y - 36,
                        zIndex: 20000,
                        pointerEvents: 'none',
                        animation: 'fadeInUp 0.2s ease',
                    }}
                >
                    <style>{`@keyframes fadeInUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }`}</style>
                    <span
                        className={`badge px-3 py-2 shadow ${copyToast.success ? 'bg-success' : 'bg-danger'}`}
                        style={{ fontSize: '0.8rem', borderRadius: '999px', whiteSpace: 'nowrap' }}
                    >
                        <i className={`bi ${copyToast.success ? 'bi-clipboard-check' : 'bi-exclamation-circle'} me-2`}></i>
                        {copyToast.success ? 'Image copiée dans le presse-papier !' : 'Erreur lors de la copie'}
                    </span>
                </div>
            )}
            <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable" style={{ maxHeight: '95vh', margin: 'auto' }}>
                <div className="modal-content" style={{ height: 'auto', maxHeight: '95vh' }}>
                    <div className="modal-header">
                        <h5 className="modal-title">Médiathèque</h5>
                        <button type="button" className="btn-close" onClick={onClose}></button>
                    </div>
                    <div className="modal-body d-flex flex-column">

                        <ul className="nav nav-tabs mb-3 flex-shrink-0">
                            <li className="nav-item"><button className={`nav-link ${activeTab === 'gallery' ? 'active' : ''}`} onClick={() => setActiveTab('gallery')}><i className="bi bi-images me-2"></i>Galerie</button></li>
                            <li className="nav-item"><button className={`nav-link ${activeTab === 'arasaac' ? 'active' : ''}`} onClick={() => setActiveTab('arasaac')}><i className="bi bi-search me-2"></i>ARASAAC</button></li>
                            <li className="nav-item"><button className={`nav-link ${activeTab === 'ai' ? 'active' : ''}`} onClick={() => setActiveTab('ai')}><i className="bi bi-stars me-2 text-warning"></i>Génération IA</button></li>
                            <li className="nav-item"><button className={`nav-link ${activeTab === 'upload' ? 'active' : ''}`} onClick={() => setActiveTab('upload')}><i className="bi bi-cloud-upload me-2"></i>Importer</button></li>
                            <li className="nav-item"><button className={`nav-link ${activeTab === 'url' ? 'active' : ''}`} onClick={() => setActiveTab('url')}><i className="bi bi-link-45deg me-2"></i>URL</button></li>
                        </ul>

                        <div className="tab-content flex-grow-1 d-flex flex-column">
                            {/* ... (Contenu inchangé) ... */}
                            {/* --- TAB: GALLERY --- */}
                            {activeTab === 'gallery' && (
                                <div className="d-flex flex-column h-100">
                                    <div className="input-group mb-2 flex-shrink-0">
                                        <span className="input-group-text bg-light"><i className="bi bi-search"></i></span>
                                        <input type="text" className="form-control" placeholder="Rechercher..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                                        {searchTerm && <button className="btn btn-outline-secondary" onClick={() => setSearchTerm('')}><i className="bi bi-x-lg"></i></button>}
                                    </div>
                                    {categories.length > 0 && (
                                        <div className="d-flex flex-wrap gap-2 mb-3 px-1 flex-shrink-0 align-items-center">
                                            <span
                                                className={`badge rounded-pill bg-${!activeCategory ? 'primary shadow-sm' : 'light text-dark border'} px-3 py-2 cursor-pointer transition-all`}
                                                style={{ cursor: 'pointer', userSelect: 'none' }}
                                                onClick={() => setActiveCategory(null)}
                                            >Toutes</span>
                                            {projectImageUrls.length > 0 && (
                                                <span
                                                    className={`badge rounded-pill bg-${activeCategory === '__PROJET__' ? 'success shadow-sm' : 'light text-dark border'} px-3 py-2 cursor-pointer transition-all`}
                                                    style={{ cursor: 'pointer', userSelect: 'none' }}
                                                    onClick={() => setActiveCategory('__PROJET__')}
                                                ><i className="bi bi-folder2-open me-1"></i>Projet</span>
                                            )}
                                            {categories.filter(cat => cat !== 'Images locales').map(cat => (
                                                <span
                                                    key={cat}
                                                    className={`badge rounded-pill bg-${activeCategory === cat ? 'primary shadow-sm' : 'light text-dark border'} px-3 py-2 cursor-pointer transition-all`}
                                                    style={{ cursor: 'pointer', userSelect: 'none' }}
                                                    onClick={() => setActiveCategory(cat)}
                                                >{cat}</span>
                                            ))}
                                        </div>
                                    )}
                                    <div className="row g-4 p-2">
                                        {filteredImages.length > 0 ? (
                                            filteredImages.map((img) => (
                                                <div key={img.id} className="col-6 col-md-3 col-lg-2 position-relative">
                                                    <div
                                                        className="card h-100 cursor-pointer border-0"
                                                        onClick={() => onSelectImage(img.url)}
                                                        onMouseEnter={() => setHoveredId(img.id)}
                                                        onMouseLeave={() => setHoveredId(null)}
                                                        style={{
                                                            transform: hoveredId === img.id ? 'scale(1.04)' : 'scale(1)',
                                                            boxShadow: hoveredId === img.id ? '0 8px 24px rgba(0,0,0,0.18)' : '0 1px 4px rgba(0,0,0,0.08)',
                                                            transition: 'transform 0.18s ease, box-shadow 0.18s ease',
                                                        }}
                                                    >
                                                        <div className="position-relative" style={{ paddingTop: '100%', backgroundColor: '#f8f9fa', borderRadius: '0.375rem 0.375rem 0 0', overflow: 'hidden' }}>
                                                            <img src={img.thumbnailUrl || img.url} loading="lazy" className="card-img-top position-absolute top-0 start-0 w-100 h-100" alt={img.name} style={{ objectFit: 'contain', padding: '5px' }} />
                                                            {img.url.includes('arasaac') && (
                                                                <img src="./picto_arasaac.png" alt="ARASAAC" className="position-absolute bottom-0 end-0 m-1" style={{ width: '24px', opacity: 0.8, pointerEvents: 'none' }} />
                                                            )}
                                                            {hoveredId === img.id && (
                                                                <div
                                                                    className="position-absolute top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
                                                                    style={{
                                                                        background: 'rgba(13, 110, 253, 0.18)',
                                                                        backdropFilter: 'blur(1px)',
                                                                        transition: 'opacity 0.18s ease',
                                                                    }}
                                                                >
                                                                    <span className="badge bg-primary px-3 py-2 shadow-sm" style={{ fontSize: '0.75rem', letterSpacing: '0.03em' }}>
                                                                        <i className="bi bi-check2-circle me-1"></i>Sélectionner
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="card-body p-2 bg-white">
                                                            <p className="card-text small text-truncate fw-bold mb-1">{img.name}</p>
                                                        </div>
                                                    </div>
                                                    {((img.isUserUploaded || galleryImages.some(g => g.id === img.id)) && !projectImageUrls.includes(img.url)) && (
                                                        <button className="btn btn-danger btn-sm position-absolute top-0 end-0 m-1 p-0 px-1 shadow transition-all" onClick={(e) => { e.stopPropagation(); if (confirm('Supprimer ?')) onDeleteImage(img.id); }} style={{ zIndex: 5 }}><i className="bi bi-x"></i></button>
                                                    )}
                                                    <button
                                                        className="btn btn-light text-secondary border-0 btn-sm position-absolute top-0 start-0 m-1 p-0 px-1 shadow-sm transition-all opacity-75"
                                                        title="Copier l'image"
                                                        style={{ zIndex: 5, fontSize: '0.8rem' }}
                                                        onMouseEnter={(e) => e.currentTarget.classList.remove('opacity-75')}
                                                        onMouseLeave={(e) => e.currentTarget.classList.add('opacity-75')}
                                                        onClick={(e) => handleCopyImage(e, img.url)}
                                                    >
                                                        <i className="bi bi-copy"></i>
                                                    </button>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="col-12 text-center py-5 text-muted">
                                                {searchTerm ? "Aucune image trouvée pour cette recherche." : "Entrez un mot-clé (ex: dormir, classe) pour afficher les images."}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* --- TAB: ARASAAC API --- */}
                            {activeTab === 'arasaac' && (
                                <div className="d-flex flex-column h-100">
                                    <div className="input-group mb-3 flex-shrink-0">
                                        <input type="text" className="form-control" placeholder="Rechercher sur ARASAAC..." maxLength={150} value={arasaacQuery} onChange={(e) => setArasaacQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleArasaacSearch()} />
                                        <button className="btn btn-primary" onClick={handleArasaacSearch} disabled={isSearching}>{isSearching ? <span className="spinner-border spinner-border-sm"></span> : <i className="bi bi-search"></i>}</button>
                                    </div>
                                    <div className="d-flex align-items-center mb-3">
                                        <div className="form-check form-switch me-3">
                                            <input className="form-check-input" type="checkbox" id="colorToggle" checked={!searchColor} onChange={(e) => setSearchColor(!e.target.checked)} />
                                            <label className="form-check-label small" htmlFor="colorToggle">Noir & Blanc</label>
                                        </div>
                                    </div>
                                    <div className="row g-4 p-2">
                                        {arasaacResults.map(item => (
                                            <div key={item._id} className="col-6 col-md-3 col-lg-2">
                                                <div
                                                    className="card h-100 cursor-pointer border-0 position-relative"
                                                    onClick={() => handleSelectArasaac(item)}
                                                    onMouseEnter={() => setHoveredId('arasaac-' + item._id)}
                                                    onMouseLeave={() => setHoveredId(null)}
                                                    style={{
                                                        transform: hoveredId === 'arasaac-' + item._id ? 'scale(1.04)' : 'scale(1)',
                                                        boxShadow: hoveredId === 'arasaac-' + item._id ? '0 8px 24px rgba(0,0,0,0.18)' : '0 1px 4px rgba(0,0,0,0.08)',
                                                        transition: 'transform 0.18s ease, box-shadow 0.18s ease',
                                                    }}
                                                >
                                                    <div className="p-3 bg-white d-flex align-items-center justify-content-center position-relative" style={{ height: '150px', overflow: 'hidden', borderRadius: '0.375rem 0.375rem 0 0' }}>
                                                        <img src={`https://api.arasaac.org/api/pictograms/${item._id}?color=${searchColor}`} className="img-fluid" style={{ maxHeight: '100%' }} />
                                                        {hoveredId === 'arasaac-' + item._id && (
                                                            <div
                                                                className="position-absolute top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
                                                                style={{ background: 'rgba(13, 110, 253, 0.18)', backdropFilter: 'blur(1px)' }}
                                                            >
                                                                <span className="badge bg-primary px-3 py-2 shadow-sm" style={{ fontSize: '0.75rem', letterSpacing: '0.03em' }}>
                                                                    <i className="bi bi-check2-circle me-1"></i>Sélectionner
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="card-footer bg-light p-2 text-center"><small className="fw-bold text-truncate d-block">{item.keywords?.[0]?.keyword}</small></div>
                                                    <button
                                                        className="btn btn-light text-secondary border-0 btn-sm position-absolute top-0 start-0 m-1 p-0 px-1 shadow-sm transition-all opacity-75"
                                                        title="Copier l'image"
                                                        style={{ zIndex: 5, fontSize: '0.8rem' }}
                                                        onMouseEnter={(e) => e.currentTarget.classList.remove('opacity-75')}
                                                        onMouseLeave={(e) => e.currentTarget.classList.add('opacity-75')}
                                                        onClick={(e) => handleCopyImage(e, `https://api.arasaac.org/api/pictograms/${item._id}?color=${searchColor}`)}
                                                    >
                                                        <i className="bi bi-copy"></i>
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* --- TAB: AI MODIFICATION --- */}
                            {activeTab === 'ai' && (
                                <div className="row h-100 p-2 g-3">
                                    {/* 1. EDITION REQUETE */}
                                    <div className="col-md-4 border-end d-flex flex-column">
                                        <label className="form-label fw-bold text-primary">1. Édition de la requête</label>

                                        <label className="form-label small fw-bold mt-2 mb-1">Contexte</label>
                                        <textarea className="form-control mb-2" rows={5} value={aiContext} onChange={(e) => setAiContext(e.target.value)}></textarea>

                                        <label className="form-label small fw-bold mb-1">Description de l'action</label>
                                        <textarea className="form-control mb-2 flex-grow-1" value={aiActionDesc} onChange={(e) => setAiActionDesc(e.target.value)}></textarea>
                                    </div>

                                    {/* 2. PROMPT OPTIONS */}
                                    <div className="col-md-4 border-end d-flex flex-column">
                                        <label className="form-label fw-bold text-primary">2. Options de l'image</label>

                                        <div className="mb-2 bg-light p-2 rounded border small">
                                            <div className="form-check">
                                                <input className="form-check-input" type="checkbox" id="aiOptWhiteBg" checked={aiOptWhiteBg} onChange={(e) => setAiOptWhiteBg(e.target.checked)} />
                                                <label className="form-check-label" htmlFor="aiOptWhiteBg">Arrière-plan blanc</label>
                                            </div>
                                            <div className="form-check">
                                                <input className="form-check-input" type="checkbox" id="aiOptNoColor" checked={aiOptNoColor} onChange={(e) => setAiOptNoColor(e.target.checked)} />
                                                <label className="form-check-label" htmlFor="aiOptNoColor">Pas de couleurs (N&B)</label>
                                            </div>
                                            <div className="form-check">
                                                <input className="form-check-input" type="checkbox" id="aiOptOutlines" checked={aiOptOutlines} onChange={(e) => setAiOptOutlines(e.target.checked)} />
                                                <label className="form-check-label" htmlFor="aiOptOutlines">Contours uniquement</label>
                                            </div>
                                            <div className="form-check">
                                                <input className="form-check-input" type="checkbox" id="aiOptSquare" checked={aiOptSquare} onChange={(e) => setAiOptSquare(e.target.checked)} />
                                                <label className="form-check-label" htmlFor="aiOptSquare">Format d'image carrée</label>
                                            </div>
                                            <div className="form-check">
                                                <input className="form-check-input" type="checkbox" id="aiOptSimplify" checked={aiOptSimplify} onChange={(e) => setAiOptSimplify(e.target.checked)} />
                                                <label className="form-check-label" htmlFor="aiOptSimplify">Simplifier l'image</label>
                                            </div>
                                        </div>

                                        <label className="form-label small fw-bold mb-1 mt-2">Prompt généré</label>
                                        <textarea className="form-control mb-3 flex-grow-1 bg-light text-muted" readOnly value={`${aiContext}\n\nDescription de l'action : ${aiActionDesc}\n\nConsignes supplémentaires :${(aiOptWhiteBg ? " L'arrière-plan doit être blanc uni." : "")}${(aiOptNoColor ? " L'image doit être en noir et blanc, sans couleurs." : "")}${(aiOptOutlines ? " Style dessin au trait (line art) uniquement, contours noirs, pas de remplissage." : "")}${(aiOptSquare ? " Le format de l'image doit être carré." : "")}${(aiOptSimplify ? " N’inclus pas d’écriture. Simplifie l’image au maximum en enlevant tout détails, par exemple ne pas mettre beaucoup de bulles et d’éclaboussures pour un pictogramme montrant comment se laver les mains." : "")}`}></textarea>

                                        <div className="d-grid gap-2">
                                            <button className="btn btn-warning text-dark" onClick={handleCopyPrompt}>
                                                <i className="bi bi-clipboard me-2"></i>Copier la requête
                                            </button>
                                            <a href="https://m365.cloud.microsoft/chat" target="_blank" rel="noreferrer" className="btn btn-outline-primary">
                                                <i className="bi bi-box-arrow-up-right me-2"></i>Ouvrir Copilot
                                            </a>
                                            <a href="https://gemini.google.com/" target="_blank" rel="noreferrer" className="btn btn-outline-dark">
                                                <i className="bi bi-box-arrow-up-right me-2"></i>Ouvrir Gemini
                                            </a>
                                        </div>
                                    </div>

                                    {/* 3. RESULT */}
                                    <div className="col-md-4 d-flex flex-column">
                                        <label className="form-label fw-bold text-primary">3. Coller l'image</label>
                                        <div className="flex-grow-1 bg-light border border-2 border-dashed rounded d-flex align-items-center justify-content-center p-3 mb-3 position-relative" style={{ minHeight: '150px' }}>
                                            {aiResultPreview ? (
                                                <img src={aiResultPreview} className="img-fluid" style={{ maxHeight: '180px' }} />
                                            ) : (
                                                <div className="text-center text-muted">
                                                    <i className="bi bi-clipboard-plus fs-1 opacity-25"></i>
                                                    <p className="small mb-0">Collez l'image ici (Ctrl+V)</p>
                                                </div>
                                            )}
                                        </div>
                                        <div className="d-flex gap-2 mt-auto">
                                            <button className="btn btn-primary w-100" disabled={!aiResultPreview} onClick={handleAiImport}><i className="bi bi-box-arrow-in-down me-1"></i>Importer</button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* --- TAB: UPLOAD --- */}
                            {activeTab === 'upload' && (
                                <div className="p-3 overflow-auto h-100">
                                    <div className="row">
                                        <div className={showUploadMeta ? "col-md-6 border-end d-flex flex-column" : "col-md-12 d-flex flex-column"}>
                                            <div className="d-flex justify-content-between align-items-center mb-2">
                                                <label className="form-label fw-bold mb-0">1. Sélectionner une image</label>
                                                <button className="btn btn-sm btn-link text-secondary p-0" title="Afficher les options d'export et métadonnées" onClick={() => setShowUploadMeta(!showUploadMeta)}>
                                                    <i className="bi bi-three-dots-vertical"></i>
                                                </button>
                                            </div>
                                            <div
                                                className={`p-4 text-center border border-2 border-dashed rounded mb-3 transition-all flex-grow-1 ${isDragging ? 'border-primary bg-light-subtle' : 'bg-light'}`}
                                                onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}
                                                style={{ minHeight: '200px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}
                                            >
                                                {uploadPreview ? (
                                                    <div className="position-relative w-100 h-100 d-flex align-items-center justify-content-center">
                                                        <img src={uploadPreview} className="img-fluid rounded shadow-sm" style={{ maxHeight: '200px' }} />
                                                        <button className="btn btn-danger btn-sm position-absolute top-0 end-0 rounded-circle" style={{ transform: 'translate(25%, -25%)', zIndex: 10 }} onClick={handleClearUpload}><i className="bi bi-x-lg"></i></button>
                                                    </div>
                                                ) : (
                                                    <div className="text-muted pointer-events-none">
                                                        <i className="bi bi-cloud-arrow-up fs-1 mb-2 d-block"></i>
                                                        <span className="fw-bold d-block">Glisser-déposer</span>
                                                        <small className="d-block mt-1">CTRL+V (pour coller l'image)</small>
                                                    </div>
                                                )}
                                                <input ref={fileInputRef} type="file" className="form-control mt-3" accept="image/png,image/jpeg,image/gif,image/webp,image/avif" onChange={handleFileSelect} />
                                            </div>
                                            <button className="btn btn-primary w-100" disabled={!uploadPreview || !uploadName} onClick={handleImport}>
                                                <i className="bi bi-box-arrow-in-down me-2"></i>Importer dans le projet
                                            </button>
                                        </div>
                                        {showUploadMeta && (
                                            <div className="col-md-6">
                                                <div className="d-flex justify-content-between align-items-center mb-2">
                                                    <label className="form-label fw-bold mb-0">2. Métadonnées & Export</label>
                                                    <button className="btn btn-sm btn-close" onClick={() => setShowUploadMeta(false)}></button>
                                                </div>
                                                <div className="mb-3"><label className="form-label">Nom</label><input type="text" className="form-control" value={uploadName} onChange={(e) => setUploadName(e.target.value)} disabled={!uploadPreview} /></div>
                                                <div className="mb-3"><label className="form-label">Tags</label><input type="text" className="form-control" value={uploadTags} onChange={(e) => setUploadTags(e.target.value)} disabled={!uploadPreview} /></div>
                                                <div className="d-grid">
                                                    <button className="btn btn-outline-success" disabled={!uploadPreview || !uploadName} onClick={() => downloadImageHelper(uploadPreview!, uploadName, uploadTags)}>
                                                        <i className="bi bi-download me-2"></i>Exporter Localement
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* --- TAB: URL --- */}
                            {activeTab === 'url' && (
                                <div className="p-3">
                                    <div className="input-group">
                                        <input type="text" className="form-control" placeholder="https://..." value={customUrl} onChange={(e) => setCustomUrl(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleCustomUrlSubmit()} />
                                        <button className="btn btn-primary" onClick={handleCustomUrlSubmit}>Valider</button>
                                    </div>
                                    <small className="text-muted mt-2 d-block">
                                        <i className="bi bi-shield-check me-1 text-success"></i>
                                        Seules les URLs <code>https://</code>, <code>http://</code> et les images <code>data:image/</code> sont acceptées.
                                    </small>
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="modal-footer flex-shrink-0">
                        <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ImagePickerModal;
