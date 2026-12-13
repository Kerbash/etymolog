import type {CSSProperties} from "react";
import IconSpan from "../../../text/iconSpan/iconSpan";

interface MiniIconCardProps {
    /** Name of the icon to display */
    iconName: string;
    /** Color of the icon */
    iconColor?: string;
    /** Size of the icon */
    iconSize?: string | number;
    /** Header text */
    header: React.ReactNode;
    /** Color of the header */
    headerColor?: string;
    /** Size of the header */
    headerSize?: string | number;
    /** Font weight of the header */
    headerWeight?: string | number;
    /** Description text */
    description: React.ReactNode;
    /** Color of the description */
    descriptionColor?: string;
    /** Size of the description */
    descriptionSize?: string | number;
    /** Additional CSS classes */
    className?: string;
    /** Inline styles */
    style?: CSSProperties;

    /** Additional props to spread */
    [key: string]: any;
}

/**
 * MiniIconCard - A component that displays an icon with header and description text
 */
export default function MiniIconCard({
                                         iconName,
                                         iconColor,
                                         iconSize = "2em",
                                         header,
                                         headerColor,
                                         headerSize = "1.2em",
                                         headerWeight = "bold",
                                         description,
                                         descriptionColor,
                                         descriptionSize,
                                         className,
                                         style,
                                         ...props
                                     }: MiniIconCardProps): React.ReactElement {
    return (
        <IconSpan
            iconName={iconName}
            iconColor={iconColor}
            iconSize={iconSize}
            className={className}
            style={style}
            {...props}
            text={
                <>
                    <h3 style={{color: headerColor, fontSize: headerSize, fontWeight: headerWeight}}>
                        {header}
                    </h3>
                    <span style={{color: descriptionColor, fontSize: descriptionSize}}>
                        {description}
                    </span>
                </>
            }
        />
    );
}