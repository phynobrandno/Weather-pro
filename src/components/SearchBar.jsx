
import {
  Search,
  MapPin,
  LoaderCircle,
  X,
  Globe2,
} from "lucide-react";

function SearchBar({
  city,
  setCity,
  onSearch,
  results,
  onSelect,
  searching,
  clearResults,
}) {
  return (
    <section className="search-section">
      <form className="search-form" onSubmit={onSearch}>
        <div className="search-input-wrapper">
          <Search size={21} />

          <input
            type="search"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Search city, state, village or country..."
            aria-label="Search any location worldwide"
          />

          {city && (
            <button
              type="button"
              className="clear-search"
              onClick={clearResults}
              aria-label="Clear search"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <button type="submit" disabled={searching}>
          {searching ? (
            <LoaderCircle className="spin" size={19} />
          ) : (
            <>
              <Search size={17} />
              Search
            </>
          )}
        </button>
      </form>

      {results.length > 0 && (
        <div className="search-results">
          <div className="results-heading">
            <div>
              <Globe2 size={17} />
              <strong>Worldwide results</strong>
            </div>

            <button
              type="button"
              onClick={clearResults}
              aria-label="Close results"
            >
              <X size={18} />
            </button>
          </div>

          {results.map((place) => (
            <button
              type="button"
              className="search-result-item"
              key={`${place.id}-${place.latitude}-${place.longitude}`}
              onClick={() => onSelect(place)}
            >
              <MapPin size={20} />

              <span>
                <strong>{place.name}</strong>

                <small>
                  {[
                    place.admin1,
                    place.admin2,
                    place.country,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </small>

                <small className="result-coordinates">
                  {Number(place.latitude).toFixed(3)}°,
                  {" "}
                  {Number(place.longitude).toFixed(3)}°
                  {place.population
                    ? ` · Population ${Number(
                        place.population
                      ).toLocaleString()}`
                    : ""}
                </small>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export default SearchBar;
