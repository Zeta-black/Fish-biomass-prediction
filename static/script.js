document.addEventListener("DOMContentLoaded", () => {
    const fileUpload = document.getElementById("file-upload");
    const thumbnailsContainer = document.getElementById("thumbnails-container");
    const batchStatus = document.getElementById("batch-status");
    const indexIndicator = document.getElementById("index-indicator");
    const viewportPlaceholder = document.getElementById("viewport-placeholder");
    const annotatedViewport = document.getElementById("annotated-viewport");
    const prevBtn = document.getElementById("prev-btn");
    const nextBtn = document.getElementById("next-btn");
    const metricCount = document.getElementById("metric-count");
    const metricWeight = document.getElementById("metric-weight");
    const statusBar = document.getElementById("status-bar");

    let stagedFiles = [];
    let currentIndex = -1;
    let resultsCache = {};

    fileUpload.addEventListener("change", (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;

        stagedFiles = files.slice(0, 10); // Clamped at 10 items maximum limit
        currentIndex = 0;
        resultsCache = {};

        thumbnailsContainer.innerHTML = "";
        batchStatus.innerText = `Staged ${stagedFiles.length} images for validation loop.`;
        indexIndicator.innerText = `Staged: 1 / ${stagedFiles.length}`;

        stagedFiles.forEach((file, index) => {
            const wrapper = document.createElement("div");
            wrapper.classList.add("thumb-wrapper");
            if (index === 0) wrapper.classList.add("active");
            wrapper.setAttribute("data-index", index);

            const img = document.createElement("img");
            img.src = URL.createObjectURL(file);
            
            wrapper.appendChild(img);
            thumbnailsContainer.appendChild(wrapper);
            wrapper.addEventListener("click", () => jumpToImage(index));
        });

        processCurrentStagedFrame();
    });

    // CLICK LISTENER ACTIONS
    prevBtn.addEventListener("click", () => {
        if (currentIndex > 0) jumpToImage(currentIndex - 1);
    });

    nextBtn.addEventListener("click", () => {
        if (currentIndex < stagedFiles.length - 1) jumpToImage(currentIndex + 1);
    });

    // ⌨️ KEYBOARD ARROW NAVIGATION MANAGEMENT INTEGRATION
    window.addEventListener("keydown", (e) => {
        if (stagedFiles.length === 0) return; // Ignore keys if no images are loaded
        
        if (e.key === "ArrowRight") {
            if (currentIndex < stagedFiles.length - 1) {
                jumpToImage(currentIndex + 1);
            }
        } else if (e.key === "ArrowLeft") {
            if (currentIndex > 0) {
                jumpToImage(currentIndex - 1);
            }
        }
    });

    function jumpToImage(index) {
        if (index < 0 || index >= stagedFiles.length) return;
        
        document.querySelectorAll(".thumb-wrapper").forEach((el, idx) => {
            if (idx === index) el.classList.add("active");
            else el.classList.remove("active");
        });

        currentIndex = index;
        indexIndicator.innerText = `Staged: ${currentIndex + 1} / ${stagedFiles.length}`;
        
        if (resultsCache[currentIndex]) {
            displayCachedResult(currentIndex);
        } else {
            processCurrentStagedFrame();
        }
    }

    function processCurrentStagedFrame() {
        if (currentIndex === -1 || currentIndex >= stagedFiles.length) return;

        const currentFile = stagedFiles[currentIndex];
        statusBar.innerText = `Evaluating Frame [${currentIndex + 1}]: running network inference vectors...`;
        metricCount.innerText = "--";
        metricWeight.innerText = "--";
        prevBtn.disabled = true;
        nextBtn.disabled = true;

        const formData = new FormData();
        formData.append("file", currentFile);

        fetch("/process-image", { method: "POST", body: formData })
        .then(res => {
            if (!res.ok) return res.json().then(data => { throw new Error(data.error || "Server Core Abort"); });
            return res.json();
        })
        .then(data => {
            resultsCache[currentIndex] = data;
            const targetThumb = document.querySelector(`.thumb-wrapper[data-index="${currentIndex}"]`);
            if (targetThumb) targetThumb.classList.add("processed");
            displayCachedResult(currentIndex);
        })
        .catch(err => {
            statusBar.innerText = `❌ Pipeline Error: ${err.message}`;
            viewportPlaceholder.innerText = `Pipeline Interrupt Error: ${err.message}`;
            viewportPlaceholder.style.display = "block";
            annotatedViewport.style.display = "none";
            updateNavigationButtonStates();
        });
    }

    function displayCachedResult(index) {
        const data = resultsCache[index];
        if (!data) return;

        viewportPlaceholder.style.display = "none";
        annotatedViewport.src = data.image_data;
        annotatedViewport.style.display = "block";

        metricCount.innerText = data.fish_count;
        metricWeight.innerText = `${data.biomass_g}g`;
        statusBar.innerText = `Inference complete. Hint: Use Left/Right Keyboard Arrow keys to flip frames.`;

        updateNavigationButtonStates();
    }

    function updateNavigationButtonStates() {
        // Enforce boundary protections dynamically based on index bounds
        prevBtn.disabled = (currentIndex <= 0);
        nextBtn.disabled = (currentIndex >= stagedFiles.length - 1);
    }
});