from pathlib import Path
import requests

root = Path(__file__).resolve().parents[1] / 'frontend' / 'public' / 'company-media'
root.mkdir(parents=True, exist_ok=True)
assets = {
    'vng-logo.png': 'https://corp.vcdn.vn/products/vng/skin-2021/dist/main/images/logo/vng-orange-stand.png',
    'fpt-logo.webp': 'https://fptsoftware.com/-/media/project/fpt-software/fso/uplift/home/logo_fpt_text_black.png?modified=20240111094946',
    'momo-logo.png': 'https://homepage.momocdn.net/img/momo-amazone-s3-api-241023151505-638652933055961843.png',
    'shopee-logo.png': 'https://deo.shopeemobile.com/shopee/shopee-mobilemall-live-sg/assets/icon_favicon_1_96.1ce0e05fc18a86e5.png',
    'techcombank-logo.svg': 'https://techcombank.com/content/dam/techcombank/public-site/seo/techcombank_logo_svg_86201e50d1.svg',
    'tiki-logo.png': 'https://salt.tikicdn.com/ts/upload/0e/07/78/ee828743c9afa9792cf20d75995e134e.png',
    'enouvo-logo.png': 'https://enouvo.com/api/assets/v1/283266ea-c096-448e-917b-261e95ab7f47/v20260818070927097-11501-479x149',
    'misa-logo.svg': 'https://www.misa.vn/wp-content/uploads/2021/03/logo.svg',
    'vng-cover.jpg': 'https://corp.vcdn.vn/products/upload/vng/source/News/vng-campus.jpg',
    'fpt-cover.png': 'https://fptsoftware.com/-/media/project/fpt-software/global/common/fptsoftware_building_d.png?modified=20230518152255',
    'enouvo-cover.jpg': 'https://enouvo.com/api/assets/v1/3cc1b78d-b2f0-40ce-8379-5a92d15bb3b0/v20260818070916470-320998-2000x1334',
    'techcombank-cover.jpg': 'https://techcombank.com/content/dam/techcombank/public-site/articles/non-blog/Toa-nha-Techcombank-Quang-Trung-7e1794d30d.jpg',
    'vinamilk-cover.png': 'https://d8um25gjecm9v.cloudfront.net/cms/home_Thumbnail_b49a7331ca_72c45e0a8e.png',
    'misa-cover.webp': 'https://www.misa.vn/sites/misa/images/pages/home-page-v3/bg-main-2.webp',
    'cmc-cover.jpg': 'https://cdn.cmc.com.vn/media/Home%20Block/banner1.jpg',
    'fpt-telecom-logo.svg': 'https://fpt.vn/_next/static/media/logo-ftel.06605224.svg',
    'vnpay-logo.svg': 'https://1889324617.cloud.edgevnpay.vn/assets/images/logo-icon/logo-primary.svg',
    'vnpay-cover.jpg': 'https://vnpay.vn/s1/statics.vnpay.vn/2022/6/0t98r20u2ruh1654574469292.jpg',
    'viettel-solutions-logo.jpg': 'https://cdn.nhansu.vn/uploads/images/1DCCE9CB/logo/2024-08/logo.jpg',
    'kms-cover.jpg': 'https://static.topcv.vn/company_covers/S0N7IDADuKjaNkmIZSX6.jpg',
    'kms-logo.webp': 'https://careers.kms-technology.com/wp-content/themes/kms-careers2020/images/kms-logo.webp',
    'masan-cover.jpg': 'https://cafefcdn.com/thumb_w/1200/203337114487263232/2026/4/5/avatar1775374874638-177537487491265168174.jpg',
    'mb-cover.jpg': 'https://vir.com.vn/stores/news_dataimages/luuhuong/122021/02/08/5011_MB_headquarter.jpg',
    'vcs-cover.png': 'https://prcdn.freetls.fastly.net/release_image/142445/21/142445-21-191284665eebdcd9ce72e2d5a67e9425-1828x861.png',
}
for name, url in assets.items():
    try:
        response = requests.get(url, timeout=20, headers={'User-Agent': 'Mozilla/5.0'})
        response.raise_for_status()
        path = root / name
        path.write_bytes(response.content)
        print(name, response.status_code, len(response.content), response.headers.get('Content-Type'))
    except Exception as error:
        print(name, 'ERROR', str(error)[:120])
