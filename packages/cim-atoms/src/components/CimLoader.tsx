import Logo from '../assets/logo.png';
import clsx from 'clsx';

interface Props {
    fullPage?: boolean;
}
export default function CimLoader({ fullPage }: Props) {
    return(
        <div className={clsx('h-full w-full flex items-center justify-center', fullPage && 'min-h-[75vh]')}>
            <img src={Logo} alt="logo-loader" className='w-64 grayscale-100 opacity-50 animate-fade'/>
        </div>
    )
}
