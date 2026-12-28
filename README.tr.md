<p align="center">
  <img src="public/logo.svg" width="96" height="96" alt="Atmos logosu" />
</p>

<h1 align="center">Atmos</h1>

<p align="center">
  <strong>Windows, macOS ve Linux için hafif, açık kaynak ve tıklama geçiren masaüstü hava durumu katmanı.</strong>
</p>

<p align="center">
  <a href="https://onursercanyilmaz.github.io/atmos/"><strong>Web Sitesi & İndir</strong></a> ·
  <a href="https://github.com/onursercanyilmaz/atmos/releases/latest"><strong>Sürümler</strong></a> ·
  <span>Türkçe</span> ·
  <a href="README.md">English</a>
</p>

<p align="center">
  <img src="public/preview.png" width="760" alt="Atmos önizleme" />
</p>

---

## Özellikler

- **Tıklama Geçiren Çoklu Monitör Desteği** — her monitör için ayrı şeffaf overlay açılır (`overlay-0`, `overlay-1`, …), monitör başına ayrı tema seçilebilir *(ör. 1. ekranda Yağmur, 2. ekranda Kar)* ve `Yenile` ile hot-plug desteklenir.
- **Taskbar & Kenar Fiziği** — yağmur taskbar üstüne çarpıp akar; kar hem üst hem alt kenarda doğal bölgesel öbekler halinde birikir; *Sadece Kenar / Taskbar* modu ekranın ortasını temiz tutar.
- **Etkileşimli İmleç Fiziği** — native OS imleç takibi (`atmos://cursor`) ile imleç çevresindeki yağmur/kar yumuşakça açılır ve **kar öbekleri fare ile süpürülebilir**.
- **6 Tema & Zengin Efektler** — *Gece Yağmuru* (hafif şimşek parlamalı), *Kış Karı* (`Yumuşak`, `Tipi`, `Kristal`), *Noel / Cozy* (bokeh + taskbar LED ışık zinciri), *Sonbahar*, *Sakura* ve *Ateşböcekleri*.
- **Canlı Hava Durumu Senkronu** — ücretsiz ve anahtarsız **Open-Meteo** API ile şehrinizin gerçek hava durumuna ve rüzgârına göre otomatik tema seçimi.
- **Sistem Tepsisi & Otomatik Başlatma** — tray ikonuna sağ tıkla hızlı tema değişimi, duraklat/devam, karı temizle, ekranları yenile ve Windows açılışta başlatma.
- **Yüksek Performans** — offscreen sprite atlas, sıfır GC recycling, DPR `1` ve `~45 FPS` sınırı.
- **Çift Dil Desteği** — Türkçe & İngilizce (`TR / EN`).

## Geliştirme

```bash
npm install
npm test
npm run dev      # Simüle edilmiş masaüstü & taskbar ile web önizleme
npm run build
npx tauri dev    # Çoklu monitör masaüstü uygulamasını başlat
npx tauri build  # Kurulum dosyasını üret (.exe/.msi/.dmg/.AppImage/.deb)
```

## Lisans

MIT — [LICENSE](LICENSE) dosyasına bakın.
