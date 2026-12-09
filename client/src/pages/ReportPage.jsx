import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import PageIntro from '../components/PageIntro.jsx';
import PreviewField from '../components/PreviewField.jsx';
import RouteLink from '../components/RouteLink.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { REPORT_CATEGORIES, submitItemReport } from '../lib/reports.js';

const INITIAL_FORM = {
  title: '',
  category: '',
  approxEventDate: '',
  coarseLocation: '',
  publicDescription: '',
  distinctiveDetails: '',
  privateDescription: '',
  exactLocationText: '',
};

function getTodayLocalIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function validateReportForm(values, todayIso) {
  const errors = {};
  const title = values.title.trim();
  const category = values.category.trim();
  const approxEventDate = values.approxEventDate.trim();
  const coarseLocation = values.coarseLocation.trim();
  const publicDescription = values.publicDescription.trim();
  const distinctiveDetails = values.distinctiveDetails.trim();
  const privateDescription = values.privateDescription.trim();
  const exactLocationText = values.exactLocationText.trim();

  if (!title) {
    errors.title = 'Enter an item name.';
  } else if (title.length > 120) {
    errors.title = 'Item name must be 120 characters or fewer.';
  }

  if (!category) {
    errors.category = 'Choose a category.';
  } else if (category.length > 80) {
    errors.category = 'Category must be 80 characters or fewer.';
  }

  if (!approxEventDate) {
    errors.approxEventDate = 'Choose the approximate date.';
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(approxEventDate)) {
    errors.approxEventDate = 'Enter a valid date.';
  } else if (approxEventDate > todayIso) {
    errors.approxEventDate = 'Date cannot be in the future.';
  }

  if (!coarseLocation) {
    errors.coarseLocation = 'Enter a general area.';
  } else if (coarseLocation.length > 160) {
    errors.coarseLocation = 'General area must be 160 characters or fewer.';
  }

  if (!publicDescription) {
    errors.publicDescription = 'Enter a public description.';
  } else if (publicDescription.length > 2000) {
    errors.publicDescription = 'Public description must be 2000 characters or fewer.';
  }

  if (!distinctiveDetails && !privateDescription) {
    errors.distinctiveDetails = 'Enter distinctive details or private notes so ownership can be verified later.';
  } else if (distinctiveDetails.length > 2000) {
    errors.distinctiveDetails = 'Distinctive details must be 2000 characters or fewer.';
  }

  if (privateDescription.length > 2000) {
    errors.privateDescription = 'Private notes must be 2000 characters or fewer.';
  }

  if (exactLocationText.length > 500) {
    errors.exactLocationText = 'Exact location must be 500 characters or fewer.';
  }

  if (publicDescription) {
    const publicNormalized = publicDescription.toLowerCase();
    if (
      (distinctiveDetails && publicNormalized === distinctiveDetails.toLowerCase())
      || (privateDescription && publicNormalized === privateDescription.toLowerCase())
    ) {
      errors.publicDescription = 'Keep private ownership details separate from the public description.';
    }
  }

  return errors;
}

const inputBaseClass = 'mt-2 block min-h-11 w-full rounded-xl border bg-white px-3.5 text-sm font-normal text-[#17382e] outline-none transition placeholder:text-[#78857d] focus:border-[#52783b] focus:ring-2 focus:ring-[#52783b]/20 disabled:cursor-not-allowed disabled:bg-[#f8faf6] disabled:text-[#53645d]';

function getFieldBorderClass(hasError) {
  return hasError ? 'border-[#c45b43]' : 'border-[#d7dfd4]';
}

function FieldError({ id, message }) {
  if (!message) return null;
  return <p id={id} className="mt-1.5 text-xs font-medium leading-5 text-[#9e3b28]">{message}</p>;
}

function ReportPage({ kind, navigate }) {
  const isLost = kind === 'lost';
  const { user, loading: authLoading, configurationError, getAccessToken } = useAuth();
  const [formValues, setFormValues] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [requiresSignInError, setRequiresSignInError] = useState(false);
  const [submittedResult, setSubmittedResult] = useState(null);

  const todayIso = getTodayLocalIsoDate();

  useEffect(() => {
    setFormValues(INITIAL_FORM);
    setFieldErrors({});
    setErrorMessage('');
    setRequiresSignInError(false);
    setSubmittedResult(null);
  }, [kind]);

  useEffect(() => {
    if (user) {
      setRequiresSignInError(false);
    }
  }, [user]);

  function handleFieldChange(field) {
    return (event) => {
      const nextValue = event.target.value;
      setFormValues((prev) => ({ ...prev, [field]: nextValue }));
      if (fieldErrors[field]) {
        setFieldErrors((prev) => {
          const updated = { ...prev };
          delete updated[field];
          return updated;
        });
      }
      if (errorMessage) setErrorMessage('');
      if (submittedResult) setSubmittedResult(null);
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setRequiresSignInError(false);
    setSubmittedResult(null);

    if (configurationError) {
      setErrorMessage(configurationError);
      return;
    }

    if (authLoading) {
      setErrorMessage('Checking your account session. Please try again in a moment.');
      return;
    }

    if (!user) {
      setRequiresSignInError(true);
      setErrorMessage(`Please sign in before submitting a ${isLost ? 'lost' : 'found'} item report.`);
      return;
    }

    const validationErrors = validateReportForm(formValues, todayIso);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setErrorMessage('Please review the highlighted fields and try again.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const accessToken = await getAccessToken();
      if (!accessToken) {
        setRequiresSignInError(true);
        setErrorMessage('Your session has expired. Please sign in again before submitting.');
        return;
      }

      const payload = {
        title: formValues.title.trim(),
        category: formValues.category.trim(),
        approxEventDate: formValues.approxEventDate.trim(),
        coarseLocation: formValues.coarseLocation.trim(),
        publicDescription: formValues.publicDescription.trim(),
        distinctiveDetails: formValues.distinctiveDetails.trim(),
        privateDescription: formValues.privateDescription.trim(),
        exactLocationText: formValues.exactLocationText.trim(),
      };

      const result = await submitItemReport({ kind, payload, accessToken });

      if (!result.ok) {
        if (result.status === 401) {
          setRequiresSignInError(true);
          setErrorMessage('Please sign in to submit your report.');
          return;
        }

        if (result.error.fields) {
          setFieldErrors(result.error.fields);
        }
        setErrorMessage(result.error.message);
        return;
      }

      setSubmittedResult(result.data);
      setFormValues(INITIAL_FORM);
    } catch {
      setErrorMessage('Could not reach the server to submit your report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-20">
      <PageIntro
        eyebrow={isLost ? 'Report lost' : 'Report found'}
        title={isLost ? 'Tell us what went missing.' : 'Tell us what you found.'}
        description={isLost
          ? 'Share public details so others can recognize the item, while keeping proof-of-ownership details stored privately.'
          : 'Share general public details so the owner can recognize their item, while keeping verification details private.'}
      />
      <div className="mt-10 grid items-start gap-6 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="rounded-[1.7rem] border border-[#e0e7dc] bg-white p-5 sm:p-8" aria-labelledby="report-form-title">
          {configurationError && (
            <p role="alert" className="mb-6 rounded-xl border border-[#e8c7b8] bg-[#fff7f2] p-4 text-sm leading-6 text-[#793e2f]">
              {configurationError}
            </p>
          )}

          {authLoading && (
            <div role="status" className="mb-6 rounded-2xl border border-[#d9e3d2] bg-[#f0f5e9] p-4 text-sm leading-6 text-[#314a37]">
              Checking your account session…
            </div>
          )}

          {!authLoading && !user && (
            <div role="status" className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#e8dbc0] bg-[#fffaf0] p-4 text-sm leading-6 text-[#685026] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-3">
                <Icon name="lock" size={19} className="mt-0.5 shrink-0 text-[#7d612e]" />
                <div>
                  <p className="font-semibold">Sign in required to submit</p>
                  <p className="mt-0.5 text-[#755b2d]">Please sign in to your FindIt AI account before submitting a report.</p>
                </div>
              </div>
              <RouteLink
                to="/sign-in"
                navigate={navigate}
                className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-full bg-[#17382e] px-4 text-xs font-semibold text-white transition hover:bg-[#285344] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b]"
              >
                Sign in
              </RouteLink>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <fieldset disabled={submitting} className="grid gap-5 sm:grid-cols-2 disabled:opacity-80">
              <legend id="report-form-title" className="mb-3 text-xl font-semibold tracking-tight text-[#203b30]">
                {isLost ? 'Lost item details' : 'Found item details'}
              </legend>

              <div className="sm:col-span-2">
                <PreviewField id="item-name" label="Item name">
                  <input
                    id="item-name"
                    name="title"
                    type="text"
                    required
                    maxLength={120}
                    placeholder={isLost ? 'e.g. Black Sony wireless headphones' : 'e.g. Blue canvas backpack'}
                    value={formValues.title}
                    onChange={handleFieldChange('title')}
                    aria-invalid={Boolean(fieldErrors.title)}
                    aria-describedby={fieldErrors.title ? 'item-name-error' : undefined}
                    className={`${inputBaseClass} ${getFieldBorderClass(fieldErrors.title)}`}
                  />
                </PreviewField>
                <FieldError id="item-name-error" message={fieldErrors.title} />
              </div>

              <div>
                <PreviewField id="category" label="Category">
                  <select
                    id="category"
                    name="category"
                    required
                    value={formValues.category}
                    onChange={handleFieldChange('category')}
                    aria-invalid={Boolean(fieldErrors.category)}
                    aria-describedby={fieldErrors.category ? 'category-error' : undefined}
                    className={`${inputBaseClass} ${getFieldBorderClass(fieldErrors.category)}`}
                  >
                    <option value="">Choose a category</option>
                    {REPORT_CATEGORIES.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </PreviewField>
                <FieldError id="category-error" message={fieldErrors.category} />
              </div>

              <div>
                <PreviewField id="item-date" label={isLost ? 'Date last seen' : 'Date found'}>
                  <input
                    id="item-date"
                    name="approxEventDate"
                    type="date"
                    required
                    max={todayIso}
                    value={formValues.approxEventDate}
                    onChange={handleFieldChange('approxEventDate')}
                    aria-invalid={Boolean(fieldErrors.approxEventDate)}
                    aria-describedby={fieldErrors.approxEventDate ? 'item-date-error' : undefined}
                    className={`${inputBaseClass} ${getFieldBorderClass(fieldErrors.approxEventDate)}`}
                  />
                </PreviewField>
                <FieldError id="item-date-error" message={fieldErrors.approxEventDate} />
              </div>

              <div className="sm:col-span-2">
                <PreviewField id="general-area" label="General area">
                  <input
                    id="general-area"
                    name="coarseLocation"
                    type="text"
                    required
                    maxLength={160}
                    placeholder="e.g. Downtown Transit Center or North Campus Library"
                    value={formValues.coarseLocation}
                    onChange={handleFieldChange('coarseLocation')}
                    aria-invalid={Boolean(fieldErrors.coarseLocation)}
                    aria-describedby={fieldErrors.coarseLocation ? 'general-area-error general-area-help' : 'general-area-help'}
                    className={`${inputBaseClass} ${getFieldBorderClass(fieldErrors.coarseLocation)}`}
                  />
                </PreviewField>
                <p id="general-area-help" className="mt-1.5 text-xs leading-5 text-[#627268]">
                  A neighborhood or public place is enough. Avoid entering a home address.
                </p>
                <FieldError id="general-area-error" message={fieldErrors.coarseLocation} />
              </div>

              <div className="sm:col-span-2">
                <PreviewField id="description" label="Public description">
                  <textarea
                    id="description"
                    name="publicDescription"
                    rows="4"
                    required
                    maxLength={2000}
                    placeholder="Describe general appearance, color, size, or brand without giving away secret identifying details."
                    value={formValues.publicDescription}
                    onChange={handleFieldChange('publicDescription')}
                    aria-invalid={Boolean(fieldErrors.publicDescription)}
                    aria-describedby={fieldErrors.publicDescription ? 'description-error description-help' : 'description-help'}
                    className={`mt-2 block w-full resize-y rounded-xl border bg-white px-3.5 py-3 text-sm font-normal text-[#17382e] outline-none transition placeholder:text-[#78857d] focus:border-[#52783b] focus:ring-2 focus:ring-[#52783b]/20 disabled:cursor-not-allowed disabled:bg-[#f8faf6] disabled:text-[#53645d] ${getFieldBorderClass(fieldErrors.publicDescription)}`}
                  />
                </PreviewField>
                <p id="description-help" className="mt-1.5 text-xs leading-5 text-[#627268]">
                  Do not enter private ownership details here. Keep serial numbers, hidden marks, and exact addresses in the private section below.
                </p>
                <FieldError id="description-error" message={fieldErrors.publicDescription} />
              </div>

              <div className="sm:col-span-2 rounded-2xl border border-[#dce5d7] bg-[#f7faf3] p-5">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 text-[#45653b]"><Icon name="lock" size={18} /></span>
                  <div>
                    <h2 className="text-base font-semibold tracking-tight text-[#203b30]">Private ownership details</h2>
                    <p className="mt-1 text-xs leading-5 text-[#53645d]">
                      Stored separately and never exposed in public listings or public API responses.
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-4">
                  <div>
                    <PreviewField id="distinctive-details" label="Distinctive ownership details">
                      <textarea
                        id="distinctive-details"
                        name="distinctiveDetails"
                        rows="3"
                        required
                        maxLength={2000}
                        placeholder={isLost
                          ? 'e.g. Serial number, engraving on the back, sticker inside lid, or items inside the pocket.'
                          : 'e.g. Markings, unique damage, contents, or details a true owner would know.'}
                        value={formValues.distinctiveDetails}
                        onChange={handleFieldChange('distinctiveDetails')}
                        aria-invalid={Boolean(fieldErrors.distinctiveDetails)}
                        aria-describedby={fieldErrors.distinctiveDetails ? 'distinctive-details-error' : undefined}
                        className={`mt-2 block w-full resize-y rounded-xl border bg-white px-3.5 py-3 text-sm font-normal text-[#17382e] outline-none transition placeholder:text-[#78857d] focus:border-[#52783b] focus:ring-2 focus:ring-[#52783b]/20 disabled:cursor-not-allowed disabled:bg-[#f8faf6] disabled:text-[#53645d] ${getFieldBorderClass(fieldErrors.distinctiveDetails)}`}
                      />
                    </PreviewField>
                    <FieldError id="distinctive-details-error" message={fieldErrors.distinctiveDetails} />
                  </div>

                  <div>
                    <PreviewField id="private-description" label="Additional private notes (optional)">
                      <textarea
                        id="private-description"
                        name="privateDescription"
                        rows="2"
                        maxLength={2000}
                        placeholder="Any extra verification context you want kept private."
                        value={formValues.privateDescription}
                        onChange={handleFieldChange('privateDescription')}
                        aria-invalid={Boolean(fieldErrors.privateDescription)}
                        aria-describedby={fieldErrors.privateDescription ? 'private-description-error' : undefined}
                        className={`mt-2 block w-full resize-y rounded-xl border bg-white px-3.5 py-3 text-sm font-normal text-[#17382e] outline-none transition placeholder:text-[#78857d] focus:border-[#52783b] focus:ring-2 focus:ring-[#52783b]/20 disabled:cursor-not-allowed disabled:bg-[#f8faf6] disabled:text-[#53645d] ${getFieldBorderClass(fieldErrors.privateDescription)}`}
                      />
                    </PreviewField>
                    <FieldError id="private-description-error" message={fieldErrors.privateDescription} />
                  </div>

                  <div>
                    <PreviewField id="exact-location" label="Exact location (optional)">
                      <input
                        id="exact-location"
                        name="exactLocationText"
                        type="text"
                        maxLength={500}
                        placeholder="e.g. Second floor reading room near east window, or exact street intersection"
                        value={formValues.exactLocationText}
                        onChange={handleFieldChange('exactLocationText')}
                        aria-invalid={Boolean(fieldErrors.exactLocationText)}
                        aria-describedby={fieldErrors.exactLocationText ? 'exact-location-error exact-location-help' : 'exact-location-help'}
                        className={`${inputBaseClass} ${getFieldBorderClass(fieldErrors.exactLocationText)}`}
                      />
                    </PreviewField>
                    <p id="exact-location-help" className="mt-1.5 text-xs leading-5 text-[#627268]">
                      Kept private. Never displayed in public item listings.
                    </p>
                    <FieldError id="exact-location-error" message={fieldErrors.exactLocationText} />
                  </div>
                </div>
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#17382e] px-6 text-sm font-semibold text-white transition hover:bg-[#285344] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b] disabled:cursor-wait disabled:bg-[#73857c]"
                >
                  {submitting
                    ? (isLost ? 'Submitting lost report…' : 'Submitting found report…')
                    : (isLost ? 'Submit lost report' : 'Submit found report')}
                </button>
              </div>
            </fieldset>

            {errorMessage && (
              <div role="alert" className="mt-5 rounded-xl border border-[#e8c7b8] bg-[#fff7f2] p-4 text-sm leading-6 text-[#793e2f]">
                <p>{errorMessage}</p>
                {requiresSignInError && (
                  <RouteLink
                    to="/sign-in"
                    navigate={navigate}
                    className="mt-2 inline-flex items-center gap-1.5 font-semibold text-[#17382e] underline decoration-[#9eb28e] underline-offset-4 hover:text-[#285344]"
                  >
                    Go to sign in <Icon name="arrowRight" size={15} />
                  </RouteLink>
                )}
              </div>
            )}

            {submittedResult?.report && (
              <div role="status" className="mt-5 rounded-xl border border-[#cbdcc0] bg-[#f3f8ed] p-4 text-sm leading-6 text-[#314a37]">
                <p className="font-semibold">{submittedResult.message}</p>
                <p className="mt-1">
                  Report <span className="font-semibold">{submittedResult.report.title}</span> is now{' '}
                  <span className="font-semibold">{submittedResult.report.status}</span> (ID:{' '}
                  <code className="rounded bg-white/80 px-1.5 py-0.5 text-xs text-[#203b30]">{submittedResult.report.id}</code>).
                  Your private ownership details were saved separately.
                </p>
                <RouteLink
                  to="/browse"
                  navigate={navigate}
                  className="mt-2 inline-flex items-center gap-1.5 font-semibold text-[#17382e] underline decoration-[#9eb28e] underline-offset-4 hover:text-[#285344]"
                >
                  Browse public reports <Icon name="arrowRight" size={15} />
                </RouteLink>
              </div>
            )}
          </form>
        </section>

        <aside className="rounded-[1.7rem] border border-[#dce5d7] bg-[#edf3e8] p-6 sm:p-7">
          <span className="grid size-11 place-items-center rounded-2xl bg-white text-[#45653b]"><Icon name="shield" size={21} /></span>
          <h2 className="mt-5 text-xl font-semibold tracking-tight text-[#203b30]">Keep private details private.</h2>
          <p className="mt-3 text-sm leading-6 text-[#53645d]">
            Public report details are published so people can spot possible matches. Distinguishing ownership details and exact locations are saved separately in private storage and excluded from public API responses.
          </p>
          <RouteLink
            to={isLost ? '/report-found' : '/report-lost'}
            navigate={navigate}
            className="mt-5 inline-flex items-center gap-2 rounded-sm text-sm font-semibold text-[#31563c] underline decoration-[#9eb28e] underline-offset-4 hover:text-[#17382e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b]"
          >
            Need the {isLost ? 'found' : 'lost'} report page? <Icon name="arrowRight" size={16} />
          </RouteLink>
        </aside>
      </div>
    </div>
  );
}

export default ReportPage;
