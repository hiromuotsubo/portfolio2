// ファーストビューの切り替え

const images = document.querySelectorAll('.first-view-img img');
let currentIndex = 0;

function showImage() {
    images[currentIndex].classList.remove('is-active');
    images[currentIndex].setAttribute('aria-hidden', 'true');

    currentIndex = (currentIndex + 1) % images.length;
    // 0 -> 1 -> 2 -> 0

    images[currentIndex].classList.add('is-active');
    images[currentIndex].removeAttribute('aria-hidden');
}

if (images.length > 1) {
    setInterval(showImage, 5000);
}

// ケチャップの演出
const firstView = document.querySelector(".first-view");
const trigger = document.querySelector(".first-view-trigger");

const ketchupObserver = new IntersectionObserver(
    (entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                firstView.classList.add("is-revealed");
            }
        });
    },
    {
        rootMargin: "0px 0px -300px 0px",
        threshold: 0
    }
);

ketchupObserver.observe(trigger);

// メニュー画面の開閉
const menuButton = document.querySelector(".menu-button");
const menuDialog = document.querySelector(".menu-dialog");
const menuClose = document.querySelector(".menu-close");

menuButton.addEventListener("click", () => {
    menuDialog.showModal();
});

menuClose.addEventListener("click", () => {
    menuDialog.close();
});

// メニュー写真の切り替え
const menuPreview = document.querySelector(".menu-preview");
const thumbnailButtons =
    document.querySelectorAll(".menu-thumbnails button");

thumbnailButtons.forEach((button) => {
    button.addEventListener("click", () => {
        const selectedImage = button.querySelector("img");

        menuPreview.src = selectedImage.src;
        menuPreview.alt = selectedImage.alt;
        thumbnailButtons.forEach((thumbnailButton) => {
            thumbnailButton.setAttribute("aria-pressed", "false");
        });

        button.setAttribute("aria-pressed", "true");
    });
});