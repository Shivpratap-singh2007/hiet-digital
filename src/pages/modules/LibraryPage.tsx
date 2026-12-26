import React, { useEffect, useState } from 'react';
import { Library, Search, RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { useDebounce } from '@/hooks/useDebounce';
import { paginateArray } from '@/lib/pagination';
import { campusService } from '@/services/campusService';
import { getIstDateString } from '@/lib/istDate';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  SkeletonBlock,
} from '@/components/ui/Primitives';

export const LibraryPage: React.FC = () => {
  const { user } = useAuth();
  const { activeRole } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 200);
  const [page, setPage] = useState(1);
  const [issueBookId, setIssueBookId] = useState('lib-2');

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery]);
  const [issueStudentId, setIssueStudentId] = useState('usr-std-aditya');

  const [newTitle, setNewTitle] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [newIsbn, setNewIsbn] = useState('');
  const [newShelf, setNewShelf] = useState('');
  const isPreviewMode = Boolean(user?.isDemo);

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const isLibrarian = activeRole === 'library_staff' || activeRole === 'admin';
  const students = snapshot.accounts.filter((a) => a.studentProfile);

  const filteredBooks = snapshot.libraryBooks.filter((b) => {
    const q = debouncedQuery.trim().toLowerCase();
    return (
      !q ||
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.isbn.toLowerCase().includes(q)
    );
  });
  const pagedBooks = paginateArray(filteredBooks, page, 6);

  // Privacy: Students only see their own borrowed books
  const visibleIssues = isLibrarian
    ? snapshot.libraryIssues
    : snapshot.libraryIssues.filter((i) => i.studentUserId === user.id);

  const handleRequestRenewal = (issueId: string) => {
    campusService.mutate((draft) => {
      const target = draft.libraryIssues.find((i) => i.id === issueId);
      if (target) target.renewalRequested = true;
    });
    pushToast('Renewal Requested', 'Library circulation desk notified.', 'success');
  };

  const handleApproveRenewal = (issueId: string) => {
    campusService.mutate((draft) => {
      const target = draft.libraryIssues.find((i) => i.id === issueId);
      if (!target) return;
      target.renewalRequested = false;
      const dt = new Date(target.dueDate);
      if (!Number.isNaN(dt.getTime())) {
        dt.setDate(dt.getDate() + 14);
        target.dueDate = getIstDateString(dt);
      }
    });
    pushToast('Renewal Approved', 'Return due date extended by 14 days.', 'success');
  };

  const handleAddBook = (): SaveResult => {
    if (!newTitle.trim() || !newAuthor.trim()) {
      return { ok: false, error: 'Book title and author are required.' };
    }
    const addedTitle = newTitle.trim();
    campusService.mutate((draft) => {
      draft.libraryBooks.unshift({
        id: `lib-${Date.now()}`,
        isbn: newIsbn.trim() || `978-${Math.floor(1000000000 + Math.random() * 8999999999)}`,
        title: addedTitle,
        author: newAuthor.trim(),
        shelfLocation: newShelf.trim() || 'GEN-A-01',
        totalCopies: 3,
        availableCopies: 3,
      });
    });
    setNewTitle('');
    setNewAuthor('');
    setNewIsbn('');
    setNewShelf('');
    return { ok: true, message: `Catalog Saved: ${addedTitle}` };
  };

  const handleIssueBook = (): SaveResult => {
    const book = snapshot.libraryBooks.find((b) => b.id === issueBookId);
    if (!book || book.availableCopies <= 0) {
      return { ok: false, error: 'No copies of this book are currently available on shelf.' };
    }
    campusService.mutate((draft) => {
      const b = draft.libraryBooks.find((x) => x.id === issueBookId);
      const student = draft.accounts.find((a) => a.id === issueStudentId);
      if (!b || !student || b.availableCopies <= 0) return;
      b.availableCopies -= 1;
      draft.libraryIssues.unshift({
        id: `iss-${Date.now()}`,
        bookId: b.id,
        bookTitle: b.title,
        studentUserId: student.id,
        studentName: student.fullName,
        issuedAt: getIstDateString(),
        dueDate: '2027-01-12',
        returnedAt: null,
        renewalRequested: false,
      });
    });
    return { ok: true, message: `Transaction Saved: ${book.title}` };
  };

  const handleReturnBook = (issueId: string) => {
    campusService.mutate((draft) => {
      const issue = draft.libraryIssues.find((i) => i.id === issueId);
      if (!issue || issue.returnedAt) return;
      issue.returnedAt = getIstDateString();
      const book = draft.libraryBooks.find((b) => b.id === issue.bookId);
      if (book) book.availableCopies = Math.min(book.totalCopies, book.availableCopies + 1);
    });
    pushToast('Book Returned', 'Shelf stock incremented.', 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Digital Library OPAC & Circulation"
        subtitle="Search catalog by title/author/ISBN, inspect shelf location & manage active book loans"
        badge="Feature 37"
      />

      <Card className="p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search CLRS, Clean Code, ISBN 978-..."
            className="pl-9"
          />
        </div>
      </Card>

      {isLibrarian && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-4 space-y-3">
            <p className="text-xs font-extrabold text-[#090D16]">Issue Book to Student</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Select value={issueBookId} onChange={(e) => setIssueBookId(e.target.value)}>
                {snapshot.libraryBooks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} ({b.availableCopies} avail)
                  </option>
                ))}
              </Select>
              <Select value={issueStudentId} onChange={(e) => setIssueStudentId(e.target.value)}>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.fullName}</option>
                ))}
              </Select>
            </div>
            <SaveActionBar
              guardKey="library-issue"
              label="Save Transaction"
              isPreviewMode={isPreviewMode}
              onSave={handleIssueBook}
            />
          </Card>

          <Card className="p-4 space-y-3">
            <p className="text-xs font-extrabold text-[#090D16]">Catalog New OPAC Book</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Book Title" required />
              <Input value={newAuthor} onChange={(e) => setNewAuthor(e.target.value)} placeholder="Author" required />
              <Input value={newShelf} onChange={(e) => setNewShelf(e.target.value)} placeholder="Shelf (CS-C-2)" />
            </div>
            <SaveActionBar
              guardKey="library-catalog"
              label="Save Book Entry"
              isDirty={Boolean(newTitle.trim() || newAuthor.trim() || newShelf.trim())}
              disabled={!newTitle.trim() || !newAuthor.trim()}
              isPreviewMode={isPreviewMode}
              onSave={handleAddBook}
            />
          </Card>
        </div>
      )}

      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {pagedBooks.items.map((book) => (
            <Card key={book.id} className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <Badge tone="navy" className="font-mono">Shelf {book.shelfLocation}</Badge>
                <Badge tone={book.availableCopies > 0 ? 'safe' : 'critical'}>
                  {book.availableCopies} / {book.totalCopies} Avail
                </Badge>
              </div>
              <h3 className="text-sm font-extrabold text-[#090D16] flex items-start gap-1.5 pt-1">
                <Library className="w-4 h-4 text-[#0A192F] shrink-0 mt-0.5" />
                <span>{book.title}</span>
              </h3>
              <p className="text-xs text-[#475569]">{book.author}</p>
              <p className="font-mono text-[10px] text-[#475569]">ISBN: {book.isbn}</p>
            </Card>
          ))}
        </div>
        <PaginationBar
          page={pagedBooks.page}
          totalPages={pagedBooks.totalPages}
          totalItems={pagedBooks.totalItems}
          onPageChange={setPage}
        />
      </div>

      {/* Active Issues */}
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
          {isLibrarian ? 'Circulation Ledger & Renewal Queue' : 'My Borrowed Books'}
        </h2>
        {visibleIssues.length === 0 ? (
          <p className="text-xs text-[#475569]">No active book loans found.</p>
        ) : (
          <div className="space-y-2.5">
            {visibleIssues.map((iss) => (
              <div
                key={iss.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-extrabold text-[#090D16]">{iss.bookTitle}</p>
                  <p className="text-[11px] text-[#475569]">
                    {iss.studentName} • Issued {iss.issuedAt} • Due {iss.dueDate}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {iss.returnedAt ? (
                    <Badge tone="safe">Returned {iss.returnedAt}</Badge>
                  ) : (
                    <>
                      {!isLibrarian && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={iss.renewalRequested}
                          onClick={() => handleRequestRenewal(iss.id)}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          {iss.renewalRequested ? 'Renewal Requested' : 'Request Renewal'}
                        </Button>
                      )}
                      {isLibrarian && iss.renewalRequested && (
                        <Button type="button" size="sm" variant="outline" onClick={() => handleApproveRenewal(iss.id)}>
                          Approve +14d Renewal
                        </Button>
                      )}
                      {isLibrarian && (
                        <Button type="button" size="sm" variant="primary" onClick={() => handleReturnBook(iss.id)}>
                          Check-In Return
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
