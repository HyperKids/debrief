import { Mark } from './components/Mark'
import { go } from './router'
import './About.css'

export function About() {
  return (
    <div className="about">
      <header>
        <Mark size={22} />
        <b>Debrief</b>
        <span className="muted">Prototype</span>
      </header>
      <p>Your attending's edits to your overnight prelims, waiting at your next shift.</p>
      <p className="muted">Built for the RSNA 2026 Vibe Coding Hackathon. Patients, reports, and clinicians are fictional. Imaging is from the de-identified public SIIM hackathon dataset.</p>
      <h3>Images</h3>
      <p className="muted">
        SIIM Hackathon Dataset (github.com/ImagingInformatics/hackathon-images), windowed and converted to WebP. CC BY 3.0.
      </p>
      <ul>
        <li>
          Chest CT and chest X-ray: LIDC-IDRI-0132. Armato III SG, McLennan G, Bidaut L, et al. Data From LIDC-IDRI. The
          Cancer Imaging Archive, 2015. doi:10.7937/K9/TCIA.2015.LO9QL9SX
        </li>
        <li>
          CT pulmonary angiogram: TCGA-17-Z058. Albertina B, Watson M, Holback C, et al. The Cancer Genome Atlas Lung
          Adenocarcinoma Collection (TCGA-LUAD). The Cancer Imaging Archive, 2016. doi:10.7937/K9/TCIA.2016.JGNIHEP5
        </li>
        <li>Night worklist thumbnails: LIDC-IDRI-0132 and TCGA-50-5072 (TCGA-LUAD), cited above, and simulated SIIM hackathon cases.</li>
      </ul>
      <nav>
        <button className="secondary" onClick={() => go('story')}>Story</button>
        <button className="secondary" onClick={() => go('tour')}>Walkthrough</button>
        <button className="secondary" onClick={() => go('app')}>App</button>
        <button className="secondary" onClick={() => go('attending')}>Attending</button>
        <button className="secondary" onClick={() => go('integration')}>Integration</button>
      </nav>
    </div>
  )
}
