document.addEventListener('DOMContentLoaded', () => {
    const root = document.documentElement;
    const toggle = document.querySelector('.theme-toggle');

    const updateThemeButton = () => {
        const isDark = root.dataset.theme === 'dark';
        toggle.setAttribute('aria-pressed', String(isDark));
        toggle.setAttribute('aria-label', `Switch to ${isDark ? 'light' : 'dark'} theme`);
        toggle.querySelector('span').textContent = isDark ? 'Light mode' : 'Dark mode';
    };

    updateThemeButton();
    toggle.addEventListener('click', () => {
        const nextTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
        root.dataset.theme = nextTheme;
        localStorage.setItem('volea-theme', nextTheme);
        updateThemeButton();
    });

    document.querySelectorAll('.photo-thumbnail').forEach((thumbnail) => {
        thumbnail.addEventListener('click', () => {
            const card = thumbnail.closest('.product-card');
            const image = card.querySelector('.product-image');
            image.src = thumbnail.dataset.photo;
            image.alt = thumbnail.dataset.alt;
            card.querySelectorAll('.photo-thumbnail').forEach((item) => {
                const selected = item === thumbnail;
                item.classList.toggle('is-selected', selected);
                item.setAttribute('aria-pressed', String(selected));
            });
        });
    });

    const detailImage = document.querySelector('[data-detail-image]');
    const lightbox = document.querySelector('[data-lightbox]');

    if (detailImage && lightbox) {
        const detailThumbnails = [...document.querySelectorAll('.detail-thumbnail')];
        const photos = detailThumbnails.length
            ? detailThumbnails.map((thumbnail) => ({
                url: thumbnail.dataset.photo,
                alt: thumbnail.dataset.alt,
            }))
            : [{url: detailImage.dataset.photo, alt: detailImage.alt}];
        const lightboxImage = lightbox.querySelector('[data-lightbox-image]');
        const lightboxCaption = lightbox.querySelector('[data-lightbox-caption]');
        const closeButton = lightbox.querySelector('.lightbox-close');
        let currentIndex = 0;
        let opener = null;

        const showPhoto = (index) => {
            currentIndex = (index + photos.length) % photos.length;
            const photo = photos[currentIndex];
            detailImage.src = photo.url;
            detailImage.dataset.photo = photo.url;
            detailImage.dataset.index = String(currentIndex);
            detailImage.alt = photo.alt;
            lightboxImage.src = photo.url;
            lightboxImage.alt = photo.alt;
            lightboxCaption.textContent = photo.alt;
            detailThumbnails.forEach((thumbnail, thumbnailIndex) => {
                const selected = thumbnailIndex === currentIndex;
                thumbnail.classList.toggle('is-selected', selected);
                thumbnail.setAttribute('aria-pressed', String(selected));
            });
        };

        detailThumbnails.forEach((thumbnail, index) => {
            thumbnail.addEventListener('click', () => showPhoto(index));
        });

        document.querySelector('[data-gallery-previous]')?.addEventListener('click', () => showPhoto(currentIndex - 1));
        document.querySelector('[data-gallery-next]')?.addEventListener('click', () => showPhoto(currentIndex + 1));

        const closeLightbox = () => {
            lightbox.hidden = true;
            document.body.classList.remove('lightbox-open');
            if (opener) opener.focus();
        };

        const openLightbox = (trigger, index) => {
            opener = trigger;
            showPhoto(index);
            lightbox.hidden = false;
            document.body.classList.add('lightbox-open');
            closeButton.focus();
        };

        document.querySelector('[data-open-lightbox]')?.addEventListener('click', (event) => {
            openLightbox(event.currentTarget, Number(detailImage.dataset.index || 0));
        });

        lightbox.querySelectorAll('[data-lightbox-close]').forEach((button) => {
            button.addEventListener('click', closeLightbox);
        });

        const previousButton = lightbox.querySelector('[data-lightbox-previous]');
        const nextButton = lightbox.querySelector('[data-lightbox-next]');
        if (previousButton) previousButton.addEventListener('click', () => showPhoto(currentIndex - 1));
        if (nextButton) nextButton.addEventListener('click', () => showPhoto(currentIndex + 1));

        document.addEventListener('keydown', (event) => {
            if (lightbox.hidden) return;
            if (event.key === 'Escape') {
                closeLightbox();
            } else if (photos.length > 1 && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
                event.preventDefault();
                showPhoto(currentIndex + (event.key === 'ArrowRight' ? 1 : -1));
            }
        });
    }

    document.querySelectorAll('[data-favorite-toggle]').forEach((button) => {
        button.addEventListener('click', () => {
            const selected = button.getAttribute('aria-pressed') !== 'true';
            button.setAttribute('aria-pressed', String(selected));
            button.innerHTML = `<span aria-hidden="true">${selected ? '♥' : '♡'}</span> ${selected ? 'Added to favorites' : 'Add to favorites'}`;
        });
    });

    const purchaseFeedback = document.querySelector('[data-purchase-feedback]');
    document.querySelectorAll('[data-cart-action], [data-buy-one-click]').forEach((button) => {
        button.addEventListener('click', () => {
            if (purchaseFeedback) purchaseFeedback.textContent = 'Online ordering is not available on this storefront yet.';
        });
    });
});