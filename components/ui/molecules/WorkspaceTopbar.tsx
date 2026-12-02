import { Button, Heading, Icon, NavSegmentLink, Text } from '../atoms';
import { BrandHeader } from './BrandHeader';

export interface WorkspaceTopbarProps {
  userName: string;
  activeSection?: 'subjects' | 'ranking' | 'none';
  userHeadingLevel?: 1 | 'span';
  pendingLogout: boolean;
  onLogout: () => void;
}

export function WorkspaceTopbar({
  userName,
  activeSection = 'none',
  userHeadingLevel = 'span',
  pendingLogout,
  onLogout,
}: WorkspaceTopbarProps) {
  return (
    <div className="cf-topbar">
      <div className="cf-topbar-inner">
        <div className="cf-topbar-primary">
          <BrandHeader />
          <nav aria-label="Navegación principal" className="cf-topbar-nav">
            <NavSegmentLink href="/" active={activeSection === 'subjects'}>
              Asignaturas
            </NavSegmentLink>
            <NavSegmentLink
              href="/ranking"
              active={activeSection === 'ranking'}
            >
              Ranking
            </NavSegmentLink>
          </nav>
        </div>
        <div className="cf-topbar-meta">
          <div className="cf-topbar-user">
            {userHeadingLevel === 1 ? (
              <Heading level={1}>{userName}</Heading>
            ) : (
              <Text as="span" variant="strong">
                {userName}
              </Text>
            )}
          </div>
          <Button
            type="button"
            variant="secondary"
            size="compact"
            disabled={pendingLogout}
            onClick={onLogout}
          >
            <Icon name={pendingLogout ? 'spinner' : 'log-out'} />
            {pendingLogout ? 'Cerrando sesión…' : 'Cerrar sesión'}
          </Button>
        </div>
      </div>
    </div>
  );
}
