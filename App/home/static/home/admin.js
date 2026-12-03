(() => {
    const findContentBlockGroup = () => Array.from(document.querySelectorAll('.inline-group'))
        .find((group) => group.querySelector('select[name$="-block_type"]'));

    const getRows = (group) => Array.from(group.querySelectorAll('.inline-related:not(.empty-form)'));

    const updateOrder = (group) => {
        const rows = getRows(group);
        rows.forEach((row, index) => {
            const orderInput = row.querySelector('input[name$="-order"]');
            if (orderInput) orderInput.value = index;

            const controls = row.querySelector('.block-reorder-controls');
            if (controls) {
                controls.querySelector('[data-move="up"]').disabled = index === 0;
                controls.querySelector('[data-move="down"]').disabled = index === rows.length - 1;
            }
        });
    };

    const updateVisibleFields = (row) => {
        const type = row.querySelector('select[name$="-block_type"]')?.value;
        const isImage = type === 'image';
        ['text'].forEach((field) => {
            const wrapper = row.querySelector(`.field-${field}`);
            if (wrapper) wrapper.hidden = isImage;
        });
        ['image', 'image_url', 'alt_text', 'caption'].forEach((field) => {
            const wrapper = row.querySelector(`.field-${field}`);
            if (wrapper) wrapper.hidden = !isImage;
        });
    };

    const initializeGroup = (group) => {
        getRows(group).forEach((row) => {
            updateVisibleFields(row);
            const heading = row.querySelector('h3');
            if (!heading || row.querySelector('.block-reorder-controls')) return;

            const controls = document.createElement('span');
            controls.className = 'block-reorder-controls';
            controls.innerHTML = '<button type="button" data-move="up" aria-label="Move block up" title="Move up">↑</button><button type="button" data-move="down" aria-label="Move block down" title="Move down">↓</button>';
            heading.append(controls);
        });
        updateOrder(group);
    };

    const initialize = () => {
        const group = findContentBlockGroup();
        if (!group || group.dataset.blockEditorReady) return;
        group.dataset.blockEditorReady = 'true';
        initializeGroup(group);

        group.addEventListener('change', (event) => {
            if (event.target.matches('select[name$="-block_type"]')) {
                updateVisibleFields(event.target.closest('.inline-related'));
            }
        });

        group.addEventListener('click', (event) => {
            const button = event.target.closest('[data-move]');
            if (!button) return;
            const row = button.closest('.inline-related');
            const rows = getRows(group);
            const index = rows.indexOf(row);
            if (button.dataset.move === 'up' && index > 0) {
                group.insertBefore(row, rows[index - 1]);
            } else if (button.dataset.move === 'down' && index < rows.length - 1) {
                group.insertBefore(rows[index + 1], row);
            }
            updateOrder(group);
        });

        new MutationObserver(() => initializeGroup(group)).observe(group, { childList: true });
        group.closest('form')?.addEventListener('submit', () => updateOrder(group));
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize);
    } else {
        initialize();
    }
})();

(function () {
    'use strict';

const initializeProductPreview = () => {
    const config = document.querySelector('#product-preview-config');
    const dialog = document.querySelector('#product-preview-dialog');
    const frame = document.querySelector('#product-preview-frame');
    const openButton = document.querySelector('#product-preview-open');
    const refreshButton = document.querySelector('#product-preview-refresh');
    const closeButton = document.querySelector('#product-preview-close');
    const form = openButton?.closest('form');

    if (!config || !dialog || !frame || !openButton || !form) return;

    let preview = null;
    let activeObjectUrls = [];
    let renderQueued = false;

    const createElement = (document, tag, className, text) => {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        return element;
    };

    const appendTextWithBreaks = (document, element, value) => {
        value.split('\n').forEach((line, index) => {
            if (index) element.append(document.createElement('br'));
            element.append(document.createTextNode(line));
        });
    };

    const getField = (name) => form.querySelector(`[name="${name}"]`);

    const getFieldValue = (name) => getField(name)?.value?.trim() || '';

    const getInlineRows = (group) => {
        if (!group) return [];
        const rows = group.dataset.inlineType === 'tabular'
            ? Array.from(group.querySelectorAll('tr.form-row'))
            : Array.from(group.querySelectorAll('.inline-related'));
        return rows.filter((row) => !row.classList.contains('empty-form')
            && !row.querySelector('input[name$="-DELETE"]:checked'));
    };

    const findPhotoGroup = () => Array.from(document.querySelectorAll('.inline-group'))
        .find((group) => group.querySelector('input[name$="-image"], input[name$="-image_url"]')
            && !group.querySelector('select[name$="-block_type"]'));

    const findBlockGroup = () => Array.from(document.querySelectorAll('.inline-group'))
        .find((group) => group.querySelector('select[name$="-block_type"]'));

    const getImageSource = (row, fieldName) => {
        const clearInput = row.querySelector(`input[name$="-${fieldName}-clear"]`);
        if (clearInput?.checked) return '';

        const fileInput = row.querySelector(`input[type="file"][name$="-${fieldName}"]`);
        if (fileInput?.files?.[0]) {
            const objectUrl = URL.createObjectURL(fileInput.files[0]);
            activeObjectUrls.push(objectUrl);
            return objectUrl;
        }

        const urlInput = row.querySelector(`input[name$="-${fieldName}_url"]`);
        if (urlInput?.value.trim()) return urlInput.value.trim();

        return row.querySelector(`.field-${fieldName} a[href]`)?.href || '';
    };


    const formatPrice = (rawPrice) => {
        if (!rawPrice) return '';
        const parsedPrice = Number.parseFloat(rawPrice);
        const formattedPrice = Number.isFinite(parsedPrice)
            ? parsedPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : rawPrice;
        const currencyCode = getFieldValue('currency').toUpperCase() || 'USD';
        const currencySymbols = { USD: '$', CAD: 'CA$', AUD: 'A$', NZD: 'NZ$', EUR: '€', GBP: '£', JPY: '¥' };
        const symbol = currencySymbols[currencyCode];
        return symbol ? `${symbol}${formattedPrice}` : `${currencyCode} ${formattedPrice}`;
    };

    const getPrice = () => formatPrice(getFieldValue('price'));

    const buildFrame = () => {
        const frameDocument = frame.contentDocument;
        if (!frameDocument || preview) return;

        const stylesheet = frameDocument.createElement('link');
        stylesheet.rel = 'stylesheet';
        stylesheet.href = config.dataset.storefrontCss;
        frameDocument.head.append(stylesheet);
        frameDocument.documentElement.dataset.theme = 'light';

        const header = createElement(frameDocument, 'header', 'topbar');
        const brand = createElement(frameDocument, 'a', 'wordmark');
        brand.append(createElement(frameDocument, 'span', 'brand-mark', 'v.'), frameDocument.createTextNode('volea'));
        const navigation = createElement(frameDocument, 'nav', 'topnav');
        navigation.append(createElement(frameDocument, 'span', 'nav-current', 'Shop'), createElement(frameDocument, 'span', '', 'Our approach'));
        const headerActions = createElement(frameDocument, 'div', 'top-actions');
        headerActions.append(createElement(frameDocument, 'span', 'admin-link', 'Admin'));
        const themeToggle = createElement(frameDocument, 'span', 'theme-toggle', 'Dark mode');
        headerActions.append(themeToggle);
        header.append(brand, navigation, headerActions);

        const main = createElement(frameDocument, 'main', 'product-detail-page');
        const breadcrumbs = createElement(frameDocument, 'nav', 'product-breadcrumbs');
        breadcrumbs.setAttribute('aria-label', 'Breadcrumb');
        const layout = createElement(frameDocument, 'section', 'product-detail-layout');
        const gallery = createElement(frameDocument, 'div', 'detail-gallery');
        const summary = createElement(frameDocument, 'div', 'product-summary');
        const badge = createElement(frameDocument, 'span', 'product-badge');
        const eyebrow = createElement(frameDocument, 'p', 'eyebrow');
        eyebrow.append(createElement(frameDocument, 'span', 'eyebrow-line'));
        const eyebrowText = createElement(frameDocument, 'span', '', 'Considered objects');
        eyebrow.append(eyebrowText);
        const title = createElement(frameDocument, 'h1');
        const socialProof = createElement(frameDocument, 'div', 'product-social-proof');
        const reference = createElement(frameDocument, 'div', 'product-reference');
        const summaryCopy = createElement(frameDocument, 'p', 'product-summary-copy', 'A considered piece, selected for everyday living.');
        summary.append(badge, eyebrow, title, socialProof, reference, summaryCopy);

        const purchaseCard = createElement(frameDocument, 'aside', 'product-purchase-card');
        purchaseCard.setAttribute('aria-label', 'Purchase and delivery information');
        const pricing = createElement(frameDocument, 'div', 'purchase-pricing');
        const price = createElement(frameDocument, 'p', 'purchase-price');
        const savings = createElement(frameDocument, 'div', 'purchase-savings');
        pricing.append(price, savings);
        const installment = createElement(frameDocument, 'p', 'installment-note');
        const purchaseActions = createElement(frameDocument, 'div', 'purchase-actions');
        const cartButton = createElement(frameDocument, 'button', 'purchase-primary', 'Add to cart');
        const buyButton = createElement(frameDocument, 'button', 'purchase-secondary', 'Buy in 1 click');
        const favoriteButton = createElement(frameDocument, 'button', 'favorite-toggle');
        [cartButton, buyButton, favoriteButton].forEach((button) => { button.type = 'button'; });
        cartButton.dataset.cartAction = '';
        buyButton.dataset.buyOneClick = '';
        favoriteButton.dataset.favoriteToggle = '';
        favoriteButton.setAttribute('aria-pressed', 'false');
        const favoriteIcon = createElement(frameDocument, 'span', '', '♡');
        favoriteIcon.setAttribute('aria-hidden', 'true');
        favoriteButton.append(favoriteIcon, frameDocument.createTextNode(' Add to favorites'));
        purchaseActions.append(cartButton, buyButton, favoriteButton);
        const feedback = createElement(frameDocument, 'p', 'purchase-feedback');
        feedback.setAttribute('aria-live', 'polite');
        [cartButton, buyButton].forEach((button) => {
            button.addEventListener('click', () => {
                feedback.textContent = 'Online ordering is not available on this storefront yet.';
            });
        });
        favoriteButton.addEventListener('click', () => {
            const selected = favoriteButton.getAttribute('aria-pressed') !== 'true';
            favoriteButton.setAttribute('aria-pressed', String(selected));
            favoriteIcon.textContent = selected ? '♥' : '♡';
            favoriteButton.lastChild.textContent = selected ? ' Added to favorites' : ' Add to favorites';
        });
        const delivery = createElement(frameDocument, 'div', 'delivery-card');
        delivery.append(createElement(frameDocument, 'h2', '', 'Delivery & pickup'));
        const deliveryNote = createElement(frameDocument, 'p');
        const pickupNote = createElement(frameDocument, 'p');
        delivery.append(deliveryNote, pickupNote);
        purchaseCard.append(pricing, installment, purchaseActions, feedback, delivery);
        layout.append(gallery, summary, purchaseCard);

        const content = createElement(frameDocument, 'section', 'product-content-flow');
        content.setAttribute('aria-label', 'Product description and details');
        const descriptionSection = createElement(frameDocument, 'section', 'legacy-description');
        descriptionSection.append(createElement(frameDocument, 'h2', '', 'About this piece'));
        const description = createElement(frameDocument, 'div', 'detail-description');
        descriptionSection.append(description);
        const blocks = createElement(frameDocument, 'div');
        const specifications = createElement(frameDocument, 'section', 'specifications');
        content.append(descriptionSection, blocks, specifications);
        const footer = createElement(frameDocument, 'footer', 'footer');
        footer.append(createElement(frameDocument, 'span', '', '© 2026 VOLEA'));

        main.append(breadcrumbs, layout, content);
        frameDocument.body.replaceChildren(header, main, footer);
        preview = {
            document: frameDocument,
            breadcrumbs,
            eyebrowText,
            badge,
            title,
            socialProof,
            reference,
            price,
            savings,
            installment,
            feedback,
            deliveryNote,
            pickupNote,
            descriptionSection,
            description,
            blocks,
            specifications,
            gallery,
        };
    };

    const renderDescription = (container, text) => {
        container.replaceChildren();
        text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean).forEach((part) => {
            const paragraph = createElement(container.ownerDocument, 'p');
            appendTextWithBreaks(container.ownerDocument, paragraph, part);
            container.append(paragraph);
        });
    };

    const renderGallery = (container, productName) => {
        const photos = getInlineRows(findPhotoGroup()).map((row) => ({
            src: getImageSource(row, 'image'),
            caption: row.querySelector('input[name$="-caption"]')?.value.trim() || '',
        })).filter((photo) => photo.src);
        container.replaceChildren();

        if (!photos.length) {
            container.append(createElement(container.ownerDocument, 'div', 'detail-image-placeholder', 'Image coming soon'));
            return;
        }

        const document = container.ownerDocument;
        const galleryContent = createElement(document, 'div', `detail-gallery-content${photos.length > 1 ? ' has-thumbnails' : ''}`);
        const thumbnails = createElement(document, 'div', 'detail-thumbnails');
        thumbnails.setAttribute('aria-label', 'Product photos');
        const stage = createElement(document, 'div', 'detail-stage');
        const mainButton = createElement(document, 'button', 'detail-photo-open');
        mainButton.type = 'button';
        mainButton.setAttribute('aria-label', `Preview ${productName} photo`);
        const mainImage = createElement(document, 'img', 'detail-image');
        mainImage.src = photos[0].src;
        mainImage.alt = photos[0].caption || productName;
        const zoomHint = createElement(document, 'span', 'photo-zoom-hint', 'View fullscreen');
        mainButton.append(mainImage, zoomHint);
        stage.append(mainButton);

        let currentIndex = 0;
        const showPhoto = (index) => {
            currentIndex = (index + photos.length) % photos.length;
            const photo = photos[currentIndex];
            mainImage.src = photo.src;
            mainImage.alt = photo.caption || productName;
            thumbnails.querySelectorAll('.detail-thumbnail').forEach((thumbnail, thumbnailIndex) => {
                const selected = thumbnailIndex === currentIndex;
                thumbnail.classList.toggle('is-selected', selected);
                thumbnail.setAttribute('aria-pressed', String(selected));
            });
        };

        photos.forEach((photo, index) => {
            if (photos.length < 2) return;
            const thumbnail = createElement(document, 'button', `detail-thumbnail${index === 0 ? ' is-selected' : ''}`);
            thumbnail.type = 'button';
            thumbnail.setAttribute('aria-label', `Show ${photo.caption || productName} photo`);
            thumbnail.setAttribute('aria-pressed', String(index === 0));
            const image = createElement(document, 'img');
            image.src = photo.src;
            image.alt = '';
            thumbnail.append(image);
            thumbnail.addEventListener('click', () => showPhoto(index));
            thumbnails.append(thumbnail);
        });

        if (photos.length > 1) {
            const previous = createElement(document, 'button', 'gallery-arrow gallery-previous', '‹');
            const next = createElement(document, 'button', 'gallery-arrow gallery-next', '›');
            previous.type = 'button';
            next.type = 'button';
            previous.setAttribute('aria-label', 'Previous product image');
            next.setAttribute('aria-label', 'Next product image');
            previous.addEventListener('click', () => showPhoto(currentIndex - 1));
            next.addEventListener('click', () => showPhoto(currentIndex + 1));
            stage.append(previous, next);
        }

        if (photos.length > 1) galleryContent.append(thumbnails);
        galleryContent.append(stage);
        container.append(galleryContent);
    };

    const renderContentBlocks = (container, productName) => {
        container.replaceChildren();
        getInlineRows(findBlockGroup()).forEach((row) => {
            const type = row.querySelector('select[name$="-block_type"]')?.value;
            const text = row.querySelector('textarea[name$="-text"], input[name$="-text"]')?.value.trim() || '';
            const caption = row.querySelector('input[name$="-caption"]')?.value.trim() || '';
            const altText = row.querySelector('input[name$="-alt_text"]')?.value.trim() || caption || productName;
            let block;

            if (type === 'heading' || type === 'subheading') {
                if (!text) return;
                block = createElement(container.ownerDocument, type === 'heading' ? 'h2' : 'h3',
                    type === 'heading' ? 'content-block-heading' : 'content-block-subheading');
                appendTextWithBreaks(container.ownerDocument, block, text);
            } else if (type === 'text') {
                if (!text) return;
                block = createElement(container.ownerDocument, 'div', 'content-block-text');
                renderDescription(block, text);
            } else if (type === 'image') {
                const src = getImageSource(row, 'image');
                if (!src) return;
                block = createElement(container.ownerDocument, 'figure', 'content-block-image');
                const image = createElement(container.ownerDocument, 'img');
                image.src = src;
                image.alt = altText;
                block.append(image);
                if (caption) block.append(createElement(container.ownerDocument, 'figcaption', '', caption));
            }

            if (block) container.append(block);
        });
    };

    const renderSpecifications = (container) => {
        container.replaceChildren();
        container.hidden = true;
        let values = {};
        try {
            const parsed = JSON.parse(getFieldValue('specifications') || '{}');
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) values = parsed;
        } catch (error) {
            return;
        }

        const entries = Object.entries(values).filter(([key, value]) => String(key).trim() && String(value).trim());
        if (!entries.length) return;
        container.hidden = false;
        container.append(createElement(container.ownerDocument, 'h2', '', 'Specifications'));
        const list = container.ownerDocument.createElement('dl');
        entries.forEach(([key, value]) => {
            const row = createElement(container.ownerDocument, 'div', 'specification-row');
            row.append(createElement(container.ownerDocument, 'dt', '', key));
            row.append(createElement(container.ownerDocument, 'dd', '', typeof value === 'string' ? value : JSON.stringify(value)));
            list.append(row);
        });
        container.append(list);
    };

    const renderMarketplaceDetails = (productName) => {
        const document = preview.document;
        const category = getFieldValue('category');
        const sku = getFieldValue('sku');
        const badge = getFieldValue('badge') || 'Thoughtfully selected';
        const rating = getFieldValue('rating');
        const reviewCount = getFieldValue('review_count');
        const orderCount = getFieldValue('order_count');

        preview.breadcrumbs.replaceChildren();
        ['Home', 'Shop', ...(category ? [category] : []), productName].forEach((label, index, list) => {
            if (index) preview.breadcrumbs.append(createElement(document, 'span', '', '/'));
            const crumb = createElement(document, 'span', '', label);
            if (index === list.length - 1) crumb.setAttribute('aria-current', 'page');
            preview.breadcrumbs.append(crumb);
        });

        preview.badge.textContent = badge;
        preview.eyebrowText.textContent = category || 'Considered objects';
        preview.title.textContent = productName;
        preview.socialProof.replaceChildren();
        preview.socialProof.hidden = true;
        if (rating) {
            const ratingLabel = createElement(document, 'span', 'product-rating');
            ratingLabel.append(createElement(document, 'span', '', '★'), document.createTextNode(` ${Number(rating).toFixed(1)} out of 5`));
            preview.socialProof.append(ratingLabel);
        }
        if (reviewCount) preview.socialProof.append(createElement(document, 'span', '', `${reviewCount} reviews`));
        if (orderCount) preview.socialProof.append(createElement(document, 'span', '', `${orderCount} orders`));
        preview.socialProof.hidden = !preview.socialProof.childElementCount;

        preview.reference.replaceChildren();
        [[sku, 'Article: '], [category, 'Category: ']].forEach(([value, label]) => {
            if (!value) return;
            const reference = createElement(document, 'span');
            reference.append(document.createTextNode(label), createElement(document, 'strong', '', value));
            preview.reference.append(reference);
        });

        preview.price.textContent = getPrice() || 'Price';
        preview.savings.replaceChildren();
        const currentPrice = Number.parseFloat(getFieldValue('price'));
        const compareAtPrice = Number.parseFloat(getFieldValue('compare_at_price'));
        if (Number.isFinite(currentPrice) && Number.isFinite(compareAtPrice) && compareAtPrice > currentPrice) {
            preview.savings.append(createElement(document, 'del', '', formatPrice(String(compareAtPrice))));
            const discount = Math.round((compareAtPrice - currentPrice) * 100 / compareAtPrice);
            preview.savings.append(createElement(document, 'span', '', `${discount}% off`));
        }
        preview.savings.hidden = !preview.savings.childElementCount;

        const installment = getFieldValue('installment_note');
        preview.installment.replaceChildren();
        preview.installment.hidden = !installment;
        if (installment) {
            preview.installment.append(createElement(document, 'span', '', '◷'), document.createTextNode(` ${installment}`));
        }

        const renderDeliveryLine = (element, icon, title, note, fallback) => {
            element.replaceChildren();
            const iconElement = createElement(document, 'span', 'delivery-icon', icon);
            iconElement.setAttribute('aria-hidden', 'true');
            const content = createElement(document, 'span');
            content.append(createElement(document, 'strong', '', title), document.createElement('br'));
            content.append(document.createTextNode(note || fallback));
            element.append(iconElement, content);
        };
        renderDeliveryLine(preview.deliveryNote, '↗', 'Delivery', getFieldValue('delivery_note'), 'Delivery options are confirmed for each order.');
        renderDeliveryLine(preview.pickupNote, '⌖', 'Pickup', getFieldValue('pickup_note'), 'Pickup availability depends on your location.');
    };

    const renderPreview = () => {
        if (!preview) return;
        const oldObjectUrls = activeObjectUrls;
        activeObjectUrls = [];

        const productName = getFieldValue('name') || getFieldValue('title') || 'Product name';
        renderMarketplaceDetails(productName);
        renderDescription(preview.description, getFieldValue('description'));
        preview.descriptionSection.hidden = !getFieldValue('description');
        renderGallery(preview.gallery, productName);
        renderContentBlocks(preview.blocks, productName);
        renderSpecifications(preview.specifications);

        oldObjectUrls.forEach((url) => URL.revokeObjectURL(url));
    };

    const queueRender = () => {
        if (!dialog.open || renderQueued) return;
        renderQueued = true;
        window.requestAnimationFrame(() => {
            renderQueued = false;
            renderPreview();
        });
    };

    const openPreview = () => {
        if (!dialog.open) dialog.showModal();
        if (preview) renderPreview();
    };

    frame.addEventListener('load', () => {
        buildFrame();
        renderPreview();
    });
    if (frame.contentDocument?.readyState === 'complete') buildFrame();

    openButton.addEventListener('click', openPreview);
    refreshButton?.addEventListener('click', renderPreview);
    closeButton?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close();
    });
    form.addEventListener('input', queueRender);
    form.addEventListener('change', queueRender);
    form.addEventListener('click', (event) => {
        if (event.target.closest('.block-reorder-controls, .add-row, input[name$="-DELETE"]')) {
            window.setTimeout(queueRender, 0);
        }
    });
    new MutationObserver(queueRender).observe(form, { childList: true, subtree: true });
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeProductPreview, { once: true });
} else {
    initializeProductPreview();
}
})();