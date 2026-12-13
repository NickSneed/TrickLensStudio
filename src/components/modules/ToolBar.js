import { forwardRef } from 'react';
import PropTypes from 'prop-types';
import PaletteSelector from './PaletteSelector.js';
import FileLoader from '../elements/FileLoader.js';
import MainButton from '../elements/MainButton.js';
import { parseSave } from 'tricklens-js';
import { convertFrameToData } from '../../utils/canvasUtils.js';
import { setItem, removeItem, KEYS } from '../../utils/storageUtils.js';
import { transformPngToGbcPhoto } from '../../utils/imageProcessingUtils.js';
import { isIOS, isMobile } from '../../utils/deviceUtils.js';
import * as styles from './ToolBar.module.css';

/**
 * ToolBar component containing controls for file loading, palette selection, and settings.
 *
 * @param {Object} props - The component props.
 * @param {Object} props.palette - The currently selected palette object.
 * @param {Function} props.setPalette - Function to update the selected palette.
 * @param {Function} props.setSaveData - Function to update the loaded save data.
 * @param {Function} props.setFrame - Function to update the selected frame.
 * @param {Function} props.setIsSettingsOpen - Function to toggle the settings menu.
 * @param {boolean} props.isSettingsOpen - Whether the settings menu is currently open.
 * @param {Object} props.saveData - The currently loaded save data object.
 * @param {Object} props.frame - The currently selected frame object.
 * @param {string} props.color - The UI color theme.
 * @param {number} props.count - The number of photos currently loaded.
 * @param {Array} props.photos - The array of visible photo objects for bulk export.
 * @param {Function} props.onBulkExport - Callback to trigger bulk export of all photos.
 * @param {React.Ref} ref - Ref forwarded to the file loader input.
 */
const ToolBar = forwardRef(
    (
        {
            palette,
            setPalette,
            setSaveData,
            setFrame,
            setIsSettingsOpen,
            isSettingsOpen,
            saveData,
            frame,
            color,
            count,
            photos,
            onBulkExport
        },
        ref
    ) => {
        /**
         * Handles file selection for both Game Boy Camera saves (.sav) and images (.png).
         * If a PNG is loaded, it is converted into a synthetic GBC photo object.
         */
        const handleFileLoad = async (input) => {
            const files = Array.isArray(input) ? input : [input];
            const savFile = files.find((f) => f.name.toLowerCase().endsWith('.sav'));

            if (savFile) {
                const saveData = parseSave(savFile.data);
                setSaveData(saveData);
                setItem(KEYS.SAVE_DATA, saveData);
                window.scrollTo(0, 0);
                return;
            }

            const pngFiles = files.filter((f) => f.name.toLowerCase().endsWith('.png'));

            if (pngFiles.length > 0) {
                const currentCount = saveData?.photos?.length || 0;
                const remaining = 30 - currentCount;

                if (remaining <= 0) {
                    alert('The photo album is full (max 30 photos).');
                    return;
                }

                if (pngFiles.length > remaining) {
                    alert(
                        `Album space is limited. Only ${remaining} of ${pngFiles.length} photos will be imported.`
                    );
                }

                const pngToProcess = pngFiles.slice(0, remaining);

                try {
                    const transformed = await Promise.all(
                        pngToProcess.map((f) => transformPngToGbcPhoto(f.data, f.name))
                    );

                    setSaveData((currentSave) => {
                        const existingPhotos = currentSave?.photos || [];
                        const startIdx = existingPhotos.length;

                        const newPhotos = transformed.map((photo, i) => ({
                            ...photo,
                            slot: startIdx + i,
                            index: startIdx + i
                        }));

                        const updatedSave = {
                            username: currentSave?.username || 'Imported',
                            photos: [...existingPhotos, ...newPhotos]
                        };

                        setItem(KEYS.SAVE_DATA, updatedSave);
                        return updatedSave;
                    });

                    window.scrollTo(0, 0);
                } catch (error) {
                    console.error('Failed to transform PNGs:', error);
                }
            }
        };

        // Set the frame
        const loadFrame = async ({ data, name }) => {
            const frameData = await convertFrameToData(data);
            const newFrame = { ...frameData, name };
            setFrame(newFrame);
            setItem(KEYS.FRAME_DATA, newFrame);
        };

        return (
            <>
                <div className={`${styles.toolbar} color${color}`}>
                    {count > 0 ? <div className={styles.photoCount}>{count}</div> : null}
                    <div className={styles.toolbaritem}>
                        <FileLoader
                            text="Load file(s) &hellip;"
                            onChange={handleFileLoad}
                            onRemove={() => {
                                setSaveData(null);
                                removeItem(KEYS.SAVE_DATA);
                            }}
                            showRemove={saveData ? true : false}
                            multiple={true}
                            accept={!isIOS() ? '.sav,.png' : null}
                            ref={ref}
                        />
                    </div>
                    <div className={styles.toolbaritem}>
                        <FileLoader
                            text="Select frame &hellip;"
                            onChange={loadFrame}
                            onRemove={() => {
                                setFrame(null);
                                removeItem(KEYS.FRAME_DATA);
                            }}
                            showRemove={frame ? true : false}
                            accept=".png"
                        />
                    </div>
                    <div className={!isMobile() ? styles.toolbarHalfGroup : styles.toolbaritem}>
                        <div className={styles.toolbaritem}>
                            <PaletteSelector
                                currentPalette={palette}
                                onPaletteChange={setPalette}
                            />
                        </div>
                        {photos && photos.length > 0 && !isMobile() ? (
                            <div className={styles.toolbaritem}>
                                <MainButton onClick={onBulkExport}>Export all</MainButton>
                            </div>
                        ) : null}
                    </div>
                    <div className={styles.settingsbutton}>
                        <button
                            className="imgButton"
                            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                        >
                            (S)
                        </button>
                    </div>
                    <button
                        type="button"
                        className={`${styles.logo} fontBold`}
                        onClick={() => window.location.reload()}
                    >
                        TrickLens Studio
                    </button>
                </div>
            </>
        );
    }
);

export default ToolBar;

ToolBar.displayName = 'ToolBar';

ToolBar.propTypes = {
    palette: PropTypes.object.isRequired,
    setPalette: PropTypes.func.isRequired,
    setSaveData: PropTypes.func.isRequired,
    setFrame: PropTypes.func.isRequired,
    setIsSettingsOpen: PropTypes.func.isRequired,
    isSettingsOpen: PropTypes.bool.isRequired,
    saveData: PropTypes.object,
    frame: PropTypes.object,
    color: PropTypes.string.isRequired,
    count: PropTypes.number.isRequired,
    photos: PropTypes.array,
    onBulkExport: PropTypes.func
};
