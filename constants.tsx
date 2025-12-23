
import React from 'react';

export const IMAGES = {
  hero_dashboard: "https://lh3.googleusercontent.com/aida-public/AB6AXuAmmpE7ng-KaToO9Vd0jVWKQElFcv_NyT32js9YndXczkdcM701gEefAntKvOEW6zIBrkyItjR3nN7DY9IQhN6n9pdTX0M56Z-H2D9y-Xto42mZI_MUK1JhHAWLWhkmljHPFKNSd94NrD7N3bJZK60BrEhUj71sqNUuJOQsIudSIokCyvexrL4qBaG-Zhxis0uWQUMKIZmkLwt8eNWPP0ZCi4zH-4NZtdpNFO8stfNWgow1n4ksy4cZbFjT9WwEJPXqbB75KX_JsznX",
  action_1: "https://lh3.googleusercontent.com/aida-public/AB6AXuBGI6Amgi271I-vmPACq8b2r_91Ch6-GfjZ1fFg2csgaBhqEEnlTCbfpP9vsljADIHbWjF8rc24INlqcs2yzonpUCQItW3fIRz0PQYrfTof4MmQd3T4CpdIRjFbywn-gSb6s9oaEqJl4laothIygGvRTFM-kVeDIeu1oX2a-e7t7nVuaxVMwA2I40n5bc_qlApj_zl00QRI_qr5iWGttnltHWFgDYkrHI9NbCY2idi3ueYrcw8Nwk_aTlDWrfp2ldT4AU1M24k9p6P5",
  action_2: "https://lh3.googleusercontent.com/aida-public/AB6AXuDFUlTcOO7BucmLEZfpeDVwyMEJ012AGtzxKNpUzUstVYj-mtUlvNNwbJMKoCuUGcMwrpajZAf4V3PCfS_yRCxH4hurHEWnP6DPXZvEPXlqZ-yleoQXIl-PTK8R61b-l2ni3fqlv-aBF8LCwfBAO2k2wEJNB_pwVkWW2Lx3mmBMBOv9KhyPMwoTqNWUEIUNu6N8q4gYCd5ChKGZKzkg1VxgK-JqZ6b-do2lXkAHCYWMUhdP24g8Eq5uvxFNDHNIvgVKJPjxRq0daPmc",
  action_3: "https://lh3.googleusercontent.com/aida-public/AB6AXuCm0Ox-7F1e7SSdbuayEF39bPAxo8_B-S9NPUuVnd0WeY6PsLl8em2cxM000D0l6TpRo7FUb43oxiU9r1rUsQcjlQVZ1fne2SoK-bqjfJsYZmlvTuymkh9k8CHXPEQsXu7Vhqz26BMLm7LnB1bLS_zSjFpO4QcMZTqQdJQitYPiUALbUkNy4fh_8VlLhywIQNPmEmIkB4eHD9Mc-3yEJ1WoLlopyxwf3fWzVK0pKg0576OUwMzerRbVGMXkF_EgSxtvKpm7ycaIhALc",
  action_4: "https://lh3.googleusercontent.com/aida-public/AB6AXuC17KlcOSIAYh7c0Z8cBg2Wp-6-OIEIEfDqCBykOeRpBXVoiILyFaxGvjScIYMmpTWYk6esnzVPhGWSdKYGzUIQldWUMp9zC_uyX5JB1OrWRDvPSrHsTGNIf8aVaovZe2JPa0tED3QvSF1Go6AHSq1jqd3AGNyGs8G2PHZyQMUjOg8CSF-rlEM8vmgk7Wo99tHjAb9naOBt4T2wQ3qJEXCdSMkahGNUqMS4jygZDy34SZudDtPxmc58ry5z5lRMookuXuLbMlTviPqE",
  action_5: "https://lh3.googleusercontent.com/aida-public/AB6AXuBpdLcgP6LDCfoJzZX4mEVOf_IeNVUHrL1ql5CsOr4GDFnZoz8CUXNwj_lgVSMZsElBsu9MaxLk--MkL3_JxqnBimmKYFC3wN50FxBazAII91gFo9I3lw5FwNb8sdDGlScFBOOLL0w9ARRhxbXdKsNVXpKD0j2mFm-EPkirTH9uLL__92LWjyProwdVxDHWiZZn8pUtaE33J8LwgbhZyvYG_mCXl0LLeiDu4epg119nWh95LPZFQ8kTDQX8k_NY09aGF_-eReOJLGaE"
};

export const Logo = () => (
  <svg className="size-6 text-primary" fill="none" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
    <path clipRule="evenodd" d="M24 18.4228L42 11.475V34.3663C42 34.7796 41.7457 35.1504 41.3601 35.2992L24 42V18.4228Z" fill="currentColor" fillRule="evenodd"></path>
    <path clipRule="evenodd" d="M24 8.18819L33.4123 11.574L24 15.2071L14.5877 11.574L24 8.18819ZM9 15.8487L21 20.4805V37.6263L9 32.9945V15.8487ZM27 37.6263V20.4805L39 15.8487V32.9945L27 37.6263ZM25.354 2.29885C24.4788 1.98402 23.5212 1.98402 22.646 2.29885L4.98454 8.65208C3.7939 9.08038 3 10.2097 3 11.475V34.3663C3 36.0196 4.01719 37.5026 5.55962 38.098L22.9197 44.7987C23.6149 45.0671 24.3851 45.0671 25.0803 44.7987L42.4404 38.098C43.9828 37.5026 45 36.0196 45 34.3663V11.475C45 10.2097 44.2061 9.08038 43.0155 8.65208L25.354 2.29885Z" fill="currentColor" fillRule="evenodd"></path>
  </svg>
);
