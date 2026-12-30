import React, { useState } from 'react';
import { FaUserCircle, FaBars, FaTimes, FaCog, FaSignOutAlt } from 'react-icons/fa';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getAdminToken, removeAdminToken } from '../services/auth';
import PlaceSearch from './Map/PlaceSearch';
import AreaSwitcher from '../features/areas/components/AreaSwitcher';
import { areaUrl } from '../features/areas/registry';
import useArea from '../features/areas/useArea';
import logoImg from '../assets/images/Logo_V1_transparent.png';

const FONT = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap';
const BAR = 'bg-[linear-gradient(90deg,#1D4ED8,#2563EB_55%,#0EA5E9)]';

function LangToggle() {
    const { i18n } = useTranslation();
    const current = i18n.language;
    const toggle = () => {
        const next = current === 'vi' ? 'en' : 'vi';
        i18n.changeLanguage(next);
        localStorage.setItem('lang', next);
    };
    return (
        <button
            onClick={toggle}
            className="hidden md:flex h-7 shrink-0 items-center gap-1 bg-white/10 hover:bg-white/20 border border-white/30 hover:border-white/50 px-2.5 rounded-full text-xs font-bold transition-all duration-200"
            title="Switch language"
        >
            <span className={current === 'vi' ? 'text-white' : 'text-white/70'}>VI</span>
            <span className="text-white/30">|</span>
            <span className={current === 'en' ? 'text-white' : 'text-white/70'}>EN</span>
        </button>
    );
}

// Công tắc bản đồ 2D (Leaflet, trang chủ) ↔ bản đồ số 3D (/ban-do-so)
function MapModeToggle({ className = '' }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const area = useArea();
    const is3d = useLocation().pathname.startsWith('/ban-do-so');
    const item = active => `flex h-[26px] items-center whitespace-nowrap px-2.5 rounded-full transition-all duration-200 ${active ? 'bg-white text-blue-700' : 'text-white hover:bg-white/15'}`;
    return (
        <div className={`shrink-0 items-center gap-0.5 bg-white/10 border border-white/30 p-0.5 rounded-full text-xs font-bold ${className}`}>
            <button className={item(!is3d)} onClick={() => is3d && navigate(areaUrl('/', area.id))}>{t('navbar.map2d')}</button>
            <button className={item(is3d)} onClick={() => !is3d && navigate(areaUrl('/ban-do-so', area.id))}>{t('navbar.map3d')}</button>
        </div>
    );
}

/** onPlace(place): đưa bản đồ của trang đang mở tới nơi vừa chọn trong ô tìm kiếm. */
export default function NavbarPublic({ onPlace }) {
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();
    const area = useArea();

    const isLoggedIn = !!getAdminToken();

    const handleLogout = () => {
        removeAdminToken();
        setIsDropdownOpen(false);
        navigate('/');
    };

    const toggleLang = () => {
        const next = i18n.language === 'vi' ? 'en' : 'vi';
        i18n.changeLanguage(next);
        localStorage.setItem('lang', next);
    };

    return (
        <div className={`relative top-0 left-0 w-full h-16 z-[1600] text-white shadow-lg flex items-center justify-between gap-4 px-4 font-map ${BAR}`}>
            <link rel="stylesheet" href={FONT} />
            {/* Ảnh logo có lề trong suốt hai bên: cắt vuông ở giữa để biểu trưng lấp đầy ô 48 px */}
            <div className="relative flex items-center gap-3 min-w-0">
                <img src={logoImg} alt="DSS Logo" className="h-12 w-12 shrink-0 object-cover" />
                <div className="flex flex-col min-w-0 max-xl:sr-only">
                    <h1 className="text-xs sm:text-sm font-bold m-0 leading-tight truncate">{t('navbar.title')}</h1>
                    <p className="hidden sm:block text-xs text-blue-100 m-0 truncate">{t('navbar.subtitle')}</p>
                </div>
            </div>

            <AreaSwitcher className="mr-auto md:mr-0 md:shrink-0" />

            {/* Center: Search Bar */}
            <div className="relative hidden md:flex flex-1 max-w-md">
                <PlaceSearch key={area.id} area={area} onPick={onPlace} />
            </div>

            {/* Right: Actions */}
            <div className="relative flex items-center gap-3">
                {/* Bản đồ 2D / 3D */}
                <MapModeToggle className="hidden md:flex" />

                {/* Language Toggle */}
                <LangToggle />

                {/* Mobile Menu Toggle */}
                <button
                    aria-label={t('map2d.menu')}
                    aria-expanded={isMobileMenuOpen}
                    className="flex h-11 w-11 items-center justify-center text-white/90 hover:text-white md:hidden"
                    onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                >
                    {isMobileMenuOpen ? <FaTimes size={20} /> : <FaBars size={20} />}
                </button>

                {isLoggedIn ? (
                    <div className="relative hidden md:block">
                        <button
                            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                            className="flex items-center gap-2.5 bg-white/10 hover:bg-white/20 border border-white/20 hover:border-white/40 px-3 py-1.5 rounded-full transition-all duration-200 group"
                        >
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white font-black text-xs shadow-sm flex-shrink-0">
                                A
                            </div>
                            <span className="text-sm font-semibold text-white/90 group-hover:text-white truncate max-w-[100px]">
                                Admin
                            </span>
                            <svg
                                className={`w-3.5 h-3.5 text-white/60 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`}
                                fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                            </svg>
                        </button>

                        {isDropdownOpen && (
                            <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl shadow-2xl py-2 text-gray-800 text-sm z-50 border border-gray-100 overflow-hidden">
                                <div className="px-4 py-3 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-100 flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-black text-sm shadow">
                                        A
                                    </div>
                                    <div>
                                        <p className="font-bold text-gray-800 leading-tight">Admin User</p>
                                        <p className="text-[10px] text-gray-500">{t('navbar.adminRole')}</p>
                                    </div>
                                </div>

                                <div className="py-1">
                                    <button
                                        onClick={() => navigate('/admin/dashboard')}
                                        className="flex items-center gap-2.5 w-full text-left px-4 py-2 hover:bg-blue-50 text-blue-700 font-semibold transition-colors"
                                    >
                                        <FaCog size={13} /> {t('navbar.manageSystem')}
                                    </button>
                                </div>

                                <div className="border-t border-gray-100 mt-1 pt-1">
                                    <button
                                        onClick={handleLogout}
                                        className="flex items-center gap-2.5 w-full text-left px-4 py-2 hover:bg-red-50 text-red-600 font-semibold transition-colors"
                                    >
                                        <FaSignOutAlt size={13} /> {t('navbar.logout')}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <button
                        onClick={() => navigate('/admin/login')}
                        className="hidden md:flex h-9 shrink-0 items-center gap-2 whitespace-nowrap bg-white text-blue-700 hover:bg-blue-50 px-4 rounded-full text-sm font-bold transition-all"
                    >
                        <FaUserCircle /> {t('navbar.login')}
                    </button>
                )}
            </div>

            {/* Mobile Menu Dropdown */}
            {isMobileMenuOpen && (
                <div className="absolute top-full left-0 w-full border-t border-white/15 md:hidden p-4 flex flex-col gap-4 shadow-xl z-[1500] bg-[linear-gradient(120deg,#1D4ED8,#2563EB_60%,#0EA5E9)] max-h-[calc(100vh-4rem)] overflow-y-auto">
                    <PlaceSearch key={area.id} area={area} onPick={place => { setIsMobileMenuOpen(false); onPlace(place); }} />

                    <MapModeToggle className="flex w-fit" />

                    {/* Mobile Lang Toggle */}
                    <button
                        onClick={toggleLang}
                        className="flex items-center gap-1 bg-white/10 border border-white/20 px-3 py-1.5 rounded-full text-xs font-bold w-fit"
                    >
                        <span className={i18n.language === 'vi' ? 'text-white' : 'text-white/70'}>VI</span>
                        <span className="text-white/30">|</span>
                        <span className={i18n.language === 'en' ? 'text-white' : 'text-white/70'}>EN</span>
                    </button>

                    {isLoggedIn ? (
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-3 border-b border-white/15 pb-3">
                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white font-black text-base shadow">
                                    A
                                </div>
                                <div>
                                    <p className="font-bold">Admin User</p>
                                    <p className="text-xs text-blue-100/70">{t('navbar.adminRole')}</p>
                                </div>
                            </div>
                            <button onClick={() => navigate('/admin/dashboard')} className="py-2 text-left text-white font-semibold flex items-center gap-2"><FaCog size={13} /> {t('navbar.manageSystem')}</button>
                            <button onClick={handleLogout} className="py-2 text-left text-red-300 flex items-center gap-2 font-semibold"><FaSignOutAlt size={13} /> {t('navbar.logout')}</button>
                        </div>
                    ) : (
                        <button
                            onClick={() => navigate('/admin/login')}
                            className="flex h-11 items-center justify-center gap-2 bg-white text-blue-700 rounded-full text-sm font-bold"
                        >
                            <FaUserCircle /> {t('navbar.login')}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
